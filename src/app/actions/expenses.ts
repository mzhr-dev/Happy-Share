"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMembership, logActivity } from "@/lib/access";
import { CATEGORIES } from "@/lib/categories";
import { db } from "@/lib/db";
import { formatMoney, toMinor } from "@/lib/money";
import { FREQUENCIES, nextOccurrence, type Frequency } from "@/lib/schedule";
import { computeSplit, SPLIT_TYPES, type SplitType } from "@/lib/split";

export type ExpenseInput = {
  description: string;
  amount: string;
  category: string;
  date: string; // yyyy-mm-dd
  splitType: SplitType;
  payers: { memberId: string; amount: string }[];
  splits: { memberId: string; value: string }[];
  repeat?: "none" | Frequency; // only when adding a new expense
  fromFund?: boolean; // paid from the group fund (payers are ignored)
};

const schema = z.object({
  description: z.string().trim().min(1, "Please describe the expense.").max(120, "Description is too long."),
  amount: z.string(),
  category: z.string().refine((c) => c in CATEGORIES, "Pick a category."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  splitType: z.enum(SPLIT_TYPES as [SplitType, ...SplitType[]]),
  payers: z.array(z.object({ memberId: z.string(), amount: z.string() })).max(100),
  splits: z.array(z.object({ memberId: z.string(), value: z.string() })).max(100),
  repeat: z.enum(["none", ...FREQUENCIES]).optional(),
  fromFund: z.boolean().optional(),
});

export async function saveExpense(
  groupId: string,
  expenseId: string | null,
  input: ExpenseInput,
): Promise<{ error: string } | undefined> {
  const { user, group } = await requireMembership(groupId);
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  const total = toMinor(data.amount);
  if (total === null || total <= 0) return { error: "Enter a valid amount, like 1200 or 99.50." };
  const date = new Date(`${data.date}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return { error: "Pick a valid date." };

  // Every person mentioned must be an active member of this group.
  const activeIds = new Set(
    (await db.member.findMany({ where: { groupId, active: true }, select: { id: true } })).map((m) => m.id),
  );
  const fromFund = data.fromFund === true;
  const mentioned = [...(fromFund ? [] : data.payers.map((p) => p.memberId)), ...data.splits.map((s) => s.memberId)];
  if (mentioned.some((id) => !activeIds.has(id))) return { error: "Someone in this expense is not in the group." };

  // Payers: the group fund, one payer who pays everything, or several payers whose amounts add up to the total.
  let payers: { memberId: string; amount: number }[];
  if (fromFund) {
    payers = [];
  } else if (data.payers.length === 0) {
    return { error: "Who paid?" };
  } else if (data.payers.length === 1) {
    payers = [{ memberId: data.payers[0].memberId, amount: total }];
  } else {
    if (new Set(data.payers.map((p) => p.memberId)).size !== data.payers.length)
      return { error: "A payer is listed twice." };
    const amounts = data.payers.map((p) => toMinor(p.amount || "0"));
    if (amounts.some((a) => a === null)) return { error: "Enter a valid amount for each payer." };
    payers = data.payers
      .map((p, i) => ({ memberId: p.memberId, amount: amounts[i]! }))
      .filter((p) => p.amount > 0);
    const paid = payers.reduce((a, p) => a + p.amount, 0);
    if (paid !== total)
      return { error: `Payers add up to ${formatMoney(paid, group.currency)}, but the expense is ${formatMoney(total, group.currency)}.` };
  }

  // Splits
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
  const splits = split.splits.filter((s) => s.amount > 0);

  const fields = {
    description: data.description,
    amount: total,
    category: data.category,
    date,
    splitType: data.splitType,
    fromFund,
  };
  const fundNote = fromFund ? " from the group fund" : "";
  if (expenseId) {
    const old = await db.expense.findFirst({ where: { id: expenseId, groupId } });
    if (!old) return { error: "This expense no longer exists." };
    await db.$transaction([
      db.expensePayer.deleteMany({ where: { expenseId } }),
      db.expenseSplit.deleteMany({ where: { expenseId } }),
      db.expense.update({
        where: { id: expenseId },
        data: { ...fields, payers: { create: payers }, splits: { create: splits } },
      }),
    ]);
    const change =
      old.amount !== total
        ? ` (${formatMoney(old.amount, group.currency)} → ${formatMoney(total, group.currency)})`
        : "";
    await logActivity(groupId, user, `edited "${data.description}"${change}`);
  } else if (data.repeat && data.repeat !== "none") {
    // Save the repeating bill and this first copy together.
    const frequency = data.repeat;
    const dayOfMonth = frequency === "monthly" ? date.getUTCDate() : null;
    await db.$transaction(async (tx) => {
      const bill = await tx.recurringBill.create({
        data: {
          groupId,
          description: data.description,
          amount: total,
          category: data.category,
          splitType: data.splitType,
          fromFund,
          frequency,
          dayOfMonth,
          nextDate: nextOccurrence(date, frequency, dayOfMonth),
          payers,
          splits,
          createdById: user.id,
        },
      });
      await tx.expense.create({
        data: { ...fields, groupId, createdById: user.id, recurringBillId: bill.id, payers: { create: payers }, splits: { create: splits } },
      });
    });
    await logActivity(
      groupId,
      user,
      `added "${data.description}" for ${formatMoney(total, group.currency)}${fundNote}, repeating every ${frequency === "weekly" ? "week" : "month"}`,
    );
  } else {
    await db.expense.create({
      data: { ...fields, groupId, createdById: user.id, payers: { create: payers }, splits: { create: splits } },
    });
    await logActivity(groupId, user, `added "${data.description}" for ${formatMoney(total, group.currency)}${fundNote}`);
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}

export async function deleteExpense(groupId: string, expenseId: string) {
  const { user, group } = await requireMembership(groupId);
  const expense = await db.expense.findFirst({ where: { id: expenseId, groupId } });
  if (!expense) redirect(`/groups/${groupId}`);
  await db.expense.delete({ where: { id: expenseId } });
  await logActivity(groupId, user, `deleted "${expense.description}" (${formatMoney(expense.amount, group.currency)})`);
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}
