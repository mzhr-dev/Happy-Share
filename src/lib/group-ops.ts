import "server-only";
import { z } from "zod";
import { CATEGORIES } from "./categories";
import { db } from "./db";
import { expensePeople } from "./privacy";
import { formatMoney, toMinor } from "./money";
import { staffParts, type OfficeInput, type StaffPart } from "./office";
import { everyWords, FREQUENCIES, nextOccurrence, type Frequency } from "./schedule";
import { computeSplit, SPLIT_TYPES, type SplitType } from "./split";

/*
 * Changes to a group's money, in two steps: prepare (check what was entered)
 * and apply (write it). Actions call both straight away; a change that needs
 * approval is prepared, saved as a request, and applied when it's approved,
 * after being prepared again so it's still valid then.
 * Kept out of "use server" files on purpose: these must not be callable from the browser.
 */

export type ExpenseInput = {
  description: string;
  amount: string;
  category: string;
  date: string; // yyyy-mm-dd
  splitType: SplitType;
  payers: { memberId: string; amount: string }[];
  splits: { memberId: string; value: string }[];
  repeat?: "none" | Frequency; // only when adding a new expense
  office?: OfficeInput; // office groups only
};

const expenseSchema = z.object({
  description: z.string().trim().min(1, "Please describe the expense.").max(120, "Description is too long."),
  amount: z.string(),
  category: z.string().refine((c) => c in CATEGORIES, "Pick a category."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  splitType: z.enum(SPLIT_TYPES as [SplitType, ...SplitType[]]),
  payers: z.array(z.object({ memberId: z.string(), amount: z.string() })).max(100),
  splits: z.array(z.object({ memberId: z.string(), value: z.string() })).max(100),
  repeat: z.enum(["none", ...FREQUENCIES]).optional(),
  office: z.object({ ownMoney: z.boolean(), percent: z.number().min(0, "Enter a percentage from 0 to 100.").max(100, "Enter a percentage from 0 to 100."), members: z.array(z.string()).max(100) }).optional(),
});

export type PreparedExpense = {
  input: ExpenseInput;
  description: string;
  total: number;
  category: string;
  date: Date;
  splitType: SplitType;
  repeat: "none" | Frequency;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number; input: number | null }[];
  ownMoney: boolean;
  staffPercent: number | null;
  staff: StaffPart[];
};

type Fail = { error: string };

export async function prepareExpense(groupId: string, currency: string, input: unknown, opts: { kind: string; expenseId?: string | null }): Promise<Fail | { prep: PreparedExpense }> {
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  const total = toMinor(data.amount);
  if (total === null || total <= 0) return { error: "Enter a valid amount, like 1200 or 99.50." };
  const date = new Date(`${data.date}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return { error: "Pick a valid date." };

  const office = opts.kind === "office" ? data.office : undefined;
  if (office) {
    if (!data.payers[0]) return { error: "Who paid?" };
    if (office.percent > 0 && office.members.length === 0) return { error: "Tick who covers the staff part." };
    if (new Set(office.members).size !== office.members.length) return { error: "A person is listed twice." };
    // In an office nobody owes anybody: the payer's own part is the whole amount. Staff parts come off their pay.
    data.payers = [{ memberId: data.payers[0].memberId, amount: data.amount }];
    data.splits = [{ memberId: data.payers[0].memberId, value: "1" }];
    data.splitType = "equal";
  } else delete data.office;

  // Every person mentioned must be an active member of this group (or already cover part of this expense).
  const activeIds = new Set(
    (await db.member.findMany({ where: { groupId, active: true }, select: { id: true } })).map((m) => m.id),
  );
  const mentioned = [...data.payers.map((p) => p.memberId), ...data.splits.map((s) => s.memberId), ...(office?.percent ? office.members : [])];
  if (office && opts.expenseId) for (const s of await db.staffShare.findMany({ where: { expenseId: opts.expenseId, expense: { groupId } }, select: { memberId: true } })) activeIds.add(s.memberId);
  if (mentioned.some((id) => !activeIds.has(id))) return { error: "Someone in this expense is not in the group." };

  // Payers: one payer who pays everything, or several payers whose amounts add up to the total.
  let payers: { memberId: string; amount: number }[];
  if (data.payers.length === 0) {
    return { error: "Who paid?" };
  } else if (data.payers.length === 1) {
    payers = [{ memberId: data.payers[0].memberId, amount: total }];
  } else {
    if (new Set(data.payers.map((p) => p.memberId)).size !== data.payers.length) return { error: "A payer is listed twice." };
    const amounts = data.payers.map((p) => toMinor(p.amount || "0"));
    if (amounts.some((a) => a === null)) return { error: "Enter a valid amount for each payer." };
    payers = data.payers.map((p, i) => ({ memberId: p.memberId, amount: amounts[i]! })).filter((p) => p.amount > 0);
    const paid = payers.reduce((a, p) => a + p.amount, 0);
    if (paid !== total)
      return { error: `Payers add up to ${formatMoney(paid, currency)}, but the expense is ${formatMoney(total, currency)}.` };
  }

  let entries: { memberId: string; value: number }[];
  if (data.splitType === "exact") {
    const values = data.splits.map((s) => toMinor(s.value || "0"));
    if (values.some((v) => v === null)) return { error: "Enter a valid amount for each person." };
    entries = data.splits.map((s, i) => ({ memberId: s.memberId, value: values[i]! }));
  } else if (data.splitType === "equal") {
    entries = data.splits.map((s) => ({ memberId: s.memberId, value: 1 }));
  } else {
    const values = data.splits.map((s) => Number(s.value || "0"));
    if (values.some((v) => !Number.isFinite(v) || v < 0)) return { error: "Enter a valid number for each person." };
    entries = data.splits.map((s, i) => ({ memberId: s.memberId, value: values[i] }));
  }
  const split = computeSplit(total, data.splitType, entries);
  if (!split.ok) return { error: split.error };

  return {
    prep: {
      input: data as ExpenseInput,
      description: data.description,
      total,
      category: data.category,
      date,
      splitType: data.splitType,
      repeat: data.repeat ?? "none",
      payers,
      splits: split.splits.filter((s) => s.amount > 0),
      ownMoney: office?.ownMoney ?? false,
      staffPercent: office?.percent ? office.percent : null,
      staff: office ? staffParts(total, office.percent, office.members) : [],
    },
  };
}

/** What a change did: words for the change history, who it involves, and the expense or payment itself. */
export type Done = { message: string; members: string[]; expenseId?: string; settlementId?: string };

const peopleIn = (p: PreparedExpense) => [...new Set([...p.payers, ...p.splits, ...p.staff].map((x) => x.memberId))];

/** Writes a prepared expense. */
export async function applyExpense(
  groupId: string,
  currency: string,
  expenseId: string | null,
  p: PreparedExpense,
  createdById: string,
): Promise<Fail | Done> {
  const members = peopleIn(p);
  const fields = { description: p.description, amount: p.total, category: p.category, date: p.date, splitType: p.splitType, fromFund: false, ownMoney: p.ownMoney, staffPercent: p.staffPercent };
  const cover = p.staffPercent ? `, staff cover ${p.staffPercent}%` : "";
  const money = (v: number) => formatMoney(v, currency);
  if (expenseId) {
    const old = await db.expense.findFirst({ where: { id: expenseId, groupId } });
    if (!old) return { error: "This expense no longer exists." };
    const before = await expensePeople(expenseId); // people taken out of it hear about it too
    await db.$transaction([
      db.expensePayer.deleteMany({ where: { expenseId } }),
      db.expenseSplit.deleteMany({ where: { expenseId } }),
      db.staffShare.deleteMany({ where: { expenseId } }),
      db.expense.update({ where: { id: expenseId }, data: { ...fields, payers: { create: p.payers }, splits: { create: p.splits }, staffShares: { create: p.staff } } }),
    ]);
    const change = old.amount !== p.total ? ` (${money(old.amount)} → ${money(p.total)})` : "";
    return { message: `edited "${p.description}"${change}`, members: [...members, ...before], expenseId };
  }
  if (p.repeat !== "none") {
    const frequency = p.repeat;
    const dayOfMonth = frequency === "monthly" ? p.date.getUTCDate() : null;
    const expense = await db.$transaction(async (tx) => {
      const bill = await tx.recurringBill.create({
        data: {
          groupId,
          description: p.description,
          amount: p.total,
          category: p.category,
          splitType: p.splitType,
          fromFund: false,
          frequency,
          dayOfMonth,
          nextDate: nextOccurrence(p.date, frequency, dayOfMonth),
          payers: p.payers,
          splits: p.splits,
          ownMoney: p.ownMoney,
          staffPercent: p.staffPercent,
          staffShares: p.staff,
          createdById,
        },
      });
      return tx.expense.create({
        data: { ...fields, groupId, createdById, recurringBillId: bill.id, payers: { create: p.payers }, splits: { create: p.splits }, staffShares: { create: p.staff } },
      });
    });
    return { message: `added "${p.description}" for ${money(p.total)}, repeating ${everyWords(frequency)}${cover}`, members, expenseId: expense.id };
  }
  const expense = await db.expense.create({ data: { ...fields, groupId, createdById, payers: { create: p.payers }, splits: { create: p.splits }, staffShares: { create: p.staff } } });
  return { message: `added "${p.description}" for ${money(p.total)}${cover}`, members, expenseId: expense.id };
}

export async function applyDeleteExpense(groupId: string, currency: string, expenseId: string): Promise<Fail | Done> {
  const expense = await db.expense.findFirst({ where: { id: expenseId, groupId } });
  if (!expense) return { error: "This expense no longer exists." };
  const members = await expensePeople(expenseId);
  await db.expense.delete({ where: { id: expenseId } });
  return { message: `deleted "${expense.description}" (${formatMoney(expense.amount, currency)})`, members };
}

export type PaymentInput = { from: string; to: string; amount: string; date: string; note: string };
export type PreparedPayment = { input: PaymentInput; from: string; to: string; fromName: string; toName: string; amount: number; date: Date; note: string | null };

export async function preparePayment(groupId: string, input: PaymentInput): Promise<Fail | { prep: PreparedPayment }> {
  const amount = toMinor(input.amount);
  const note = input.note.trim().slice(0, 120) || null;
  if (!input.from || !input.to) return { error: "Pick who paid and who received." };
  if (input.from === input.to) return { error: "The payer and receiver must be different people." };
  if (amount === null || amount <= 0) return { error: "Enter a valid amount." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { error: "Pick a date." };
  const people = await db.member.findMany({ where: { groupId, id: { in: [input.from, input.to] }, active: true } });
  if (people.length !== 2) return { error: "Both people must be in the group." };
  const name = (id: string) => people.find((p) => p.id === id)!.name;
  return {
    prep: { input, from: input.from, to: input.to, fromName: name(input.from), toName: name(input.to), amount, date: new Date(`${input.date}T12:00:00Z`), note },
  };
}

export async function applyPayment(groupId: string, currency: string, p: PreparedPayment, createdById: string): Promise<Done> {
  const s = await db.settlement.create({ data: { groupId, fromMemberId: p.from, toMemberId: p.to, amount: p.amount, date: p.date, note: p.note, createdById } });
  return { message: `recorded that ${p.fromName} paid ${p.toName} ${formatMoney(p.amount, currency)}`, members: [p.from, p.to], settlementId: s.id };
}

export async function applyDeletePayment(groupId: string, currency: string, settlementId: string): Promise<Fail | Done> {
  const s = await db.settlement.findFirst({ where: { id: settlementId, groupId }, include: { from: true, to: true } });
  if (!s) return { error: "This payment no longer exists." };
  await db.settlement.delete({ where: { id: s.id } });
  return { message: `deleted the payment ${s.from.name} → ${s.to.name} (${formatMoney(s.amount, currency)})`, members: [s.fromMemberId, s.toMemberId] };
}

export type RequestKind = "expense.create" | "expense.update" | "expense.delete" | "payment.create" | "payment.delete" | "salary.create" | "income.create";

/** Saves a member's change as a request for an admin or manager to approve. */
export async function createRequest(
  groupId: string,
  memberId: string,
  r: { kind: RequestKind; targetId?: string | null; payload: object; summary: string; amount?: number | null },
) {
  return db.changeRequest.create({
    data: { groupId, memberId, kind: r.kind, targetId: r.targetId ?? null, payload: r.payload, summary: r.summary.slice(0, 200), amount: r.amount ?? null },
  });
}
