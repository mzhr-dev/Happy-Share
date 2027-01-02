import "server-only";
import type { Prisma } from "@prisma/client";
import { balancesFromTotals } from "./balances";
import { categoryOf } from "./categories";
import { db } from "./db";
import { memberTotals, withDueBills } from "./group-data";
import type { Done } from "./group-ops";
import { formatMoney, toMajorString, toMinor } from "./money";
import { commissionOf, ledgerCategories, ledgerDays, ledgerTotals, payWords, toPercent, type Ledger, type LedgerRow } from "./office";
import { expenseWhere, isOfficeStyle, strictViewerOf, viewerOf } from "./privacy";
import { monthKey, shiftMonth } from "./report";
import { canManage } from "./roles";
import { isSalaryKind, rateFor, SALARY_KINDS, salarySheet } from "./salary";
import { autoEntries, salaryMonth } from "./salary-data";

type OfficeGroup = { id: string; name: string; currency: string; membersSeeAll: boolean };
type Me = { id: string; role: string; userId: string | null; group: { membersSeeAll: boolean } };

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** One month of the office's book. Staff get only the lines that involve them, and no office totals. */
export async function loadLedger(group: OfficeGroup, me: Me, asked?: string | null): Promise<Ledger> {
  return withDueBills([group.id], () => ledger(group, me, asked));
}

async function ledger(group: OfficeGroup, me: Me, asked?: string | null): Promise<Ledger> {
  const { month, thisMonth } = salaryMonth(asked);
  const manages = canManage(me.role);
  const viewer = viewerOf(me);
  const strict = strictViewerOf(me); // income and pay stay private even when members may see all expenses
  const date = { gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`) };
  const own = strict ? { memberId: strict.memberId } : {};
  const incomeWhere: Prisma.IncomeWhereInput = strict ? { OR: [{ memberId: strict.memberId }, { createdById: strict.userId }] } : {};
  const [members, expenses, incomes, entries, rates, auto, totals, anyExpense, anyIncome] = await Promise.all([
    db.member.findMany({ where: { groupId: group.id }, select: { id: true, name: true, active: true, commissionPercent: true } }),
    db.expense.findMany({ where: { groupId: group.id, date, ...expenseWhere(viewer) }, include: { payers: true, splits: true, staffShares: true } }),
    db.income.findMany({ where: { groupId: group.id, date, ...incomeWhere } }),
    db.salaryEntry.findMany({ where: { groupId: group.id, month: { lte: month }, ...own } }),
    db.salaryRate.findMany({ where: { groupId: group.id, ...own } }),
    autoEntries(group.id, month, strict?.memberId),
    memberTotals({ groupId: group.id }),
    db.expense.findFirst({ where: { groupId: group.id, ...expenseWhere(viewer) }, select: { id: true } }),
    db.income.findFirst({ where: { groupId: group.id, ...incomeWhere }, select: { id: true } }),
  ]);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const name = (id: string | null) => (id === me.id ? "You" : (id && names.get(id)) || "Someone");
  const money = (n: number) => formatMoney(n, group.currency);

  const rows: LedgerRow[] = [
    ...incomes.map((i): LedgerRow => ({
      id: i.id,
      type: "income",
      icon: "💰",
      title: i.description,
      sub: i.memberId ? `Brought in by ${i.memberId === me.id ? "you" : name(i.memberId)}${i.commission ? `, ${money(i.commission)} commission` : ""}` : "Income",
      amount: i.amount,
      staff: 0,
      day: isoDay(i.date),
      at: i.createdAt.toISOString(),
      path: manages ? `/groups/${group.id}/income/${i.id}` : null,
    })),
    ...expenses.map((e): LedgerRow => {
      const mine = e.staffShares.find((s) => s.memberId === me.id)?.amount ?? 0;
      const staff = viewer && e.createdById !== me.userId ? mine : e.staffShares.reduce((a, s) => a + s.amount, 0);
      const paid = !isOfficeStyle("office", e) ? `${e.payers.length === 1 ? name(e.payers[0]!.memberId) : `${e.payers.length} people`} paid` : e.ownMoney ? `${name(e.payers[0]!.memberId)} paid, own money` : "Office paid";
      return {
        id: e.id,
        type: "expense",
        icon: categoryOf(e.category).icon,
        title: e.description,
        sub: staff ? `${paid}, ${viewer && mine ? `you cover ${money(mine)}` : `staff cover ${money(staff)}`}` : paid,
        amount: e.amount,
        staff,
        day: isoDay(e.date),
        at: e.createdAt.toISOString(),
        path: `/groups/${group.id}/expenses/${e.id}`,
        repeating: !!e.recurringBillId,
      };
    }),
    ...entries
      .filter((e) => e.date >= date.gte && e.date < date.lt)
      .map((e): LedgerRow => {
        const k = isSalaryKind(e.kind) ? SALARY_KINDS[e.kind] : null;
        const spent = e.kind === "spent"; // bought something for the office: a cost like any other
        return {
          id: e.id,
          type: spent ? "expense" : "pay",
          icon: k?.icon ?? "💼",
          title: spent ? e.note || "Spent for the office" : `${k?.label ?? e.kind}: ${name(e.memberId)}`,
          sub: spent ? `${name(e.memberId)} paid, own money` : e.note || "Staff pay",
          amount: e.amount,
          staff: 0,
          day: isoDay(e.date),
          at: e.createdAt.toISOString(),
          path: `/groups/${group.id}/salary/${e.memberId}?month=${e.month}`,
        };
      }),
  ];

  const sheetOf = (id: string) => salarySheet(rates.filter((r) => r.memberId === id), [...entries, ...auto].filter((e) => e.memberId === id), month);
  const balances = balancesFromTotals(members.map((m) => m.id), totals);
  const meRow = members.find((m) => m.id === me.id);
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    manages,
    fresh: !anyExpense && !anyIncome,
    staffCount: members.filter((m) => m.active && m.id !== me.id).length,
    totals: manages ? ledgerTotals(rows, members.map((m) => sheetOf(m.id))) : null,
    categories: manages ? ledgerCategories(rows.filter((r) => r.type === "expense").map((r) => ({ category: expenses.find((e) => e.id === r.id)?.category ?? "general", amount: r.amount - r.staff }))) : [],
    days: ledgerDays(rows),
    mine: { memberId: me.id, salary: rateFor(rates.filter((r) => r.memberId === me.id), month), percent: meRow?.commissionPercent ?? null, sheet: sheetOf(me.id) },
    oldBalances: manages ? [...balances.values()].some((b) => b !== 0) : (balances.get(me.id) ?? 0) !== 0,
  };
}

/** The people an office form can pick: everyone for managers, only themselves for staff. `earns`: has a salary or commission. */
export async function officePeople(groupId: string, me: { id: string; role: string }) {
  const [members, rates] = await Promise.all([
    db.member.findMany({ where: { groupId, active: true, ...(canManage(me.role) ? {} : { id: me.id }) }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true, role: true, job: true, commissionPercent: true } }),
    db.salaryRate.findMany({ where: { groupId }, select: { memberId: true, fromMonth: true, amount: true } }),
  ]);
  const month = monthKey(new Date());
  const manages = canManage(me.role);
  return members
    .map((m) => ({
      id: m.id,
      name: m.name,
      job: m.job,
      earns: m.commissionPercent != null || !!rateFor(rates.filter((r) => r.memberId === m.id), month),
      percent: manages || m.id === me.id ? m.commissionPercent : null,
    }))
    .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));
}
export type OfficePerson = Awaited<ReturnType<typeof officePeople>>[number];

/** Someone's details for the staff form. */
export async function staffDetails(groupId: string, memberId: string) {
  const m = await db.member.findFirst({ where: { id: memberId, groupId }, include: { salaryRates: true } });
  if (!m) return null;
  const salary = rateFor(m.salaryRates, monthKey(new Date()));
  return { id: m.id, name: m.name, job: m.job, role: m.role, salary: salary ? toMajorString(salary) : "", percent: m.commissionPercent, pay: salary, words: (currency: string) => payWords(salary, m.commissionPercent, currency) };
}

// ---------- Income ----------

export type IncomeInput = { description: string; amount: string; date: string; memberId: string; percent: string };
export type PreparedIncome = { input: IncomeInput; description: string; amount: number; date: Date; memberId: string | null; name: string | null; userId: string | null; percent: number | null; commission: number };

/** Checks an income. Commission: what was typed, or the person's own percentage when nothing was. */
export async function prepareIncome(groupId: string, input: IncomeInput, keepMember?: string | null): Promise<{ error: string } | { prep: PreparedIncome }> {
  const description = String(input.description ?? "").trim();
  if (!description) return { error: "What was it for?" };
  if (description.length > 120) return { error: "Description is too long." };
  const amount = toMinor(input.amount);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount, like 1200 or 99.50." };
  if (amount > 2_000_000_000) return { error: "That amount is too big." };
  const date = new Date(`${input.date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(date.getTime())) return { error: "Pick a date." };
  if (!input.memberId) return { prep: { input, description, amount, date, memberId: null, name: null, userId: null, percent: null, commission: 0 } };
  const m = await db.member.findFirst({ where: { id: input.memberId, groupId, ...(input.memberId === keepMember ? {} : { active: true }) } });
  if (!m) return { error: "This person isn't in the group any more." };
  const typed = String(input.percent ?? "").trim();
  const percent = typed === "" ? m.commissionPercent : toPercent(typed);
  if (typed !== "" && percent === null) return { error: "Enter a percentage from 0 to 100." };
  return { prep: { input, description, amount, date, memberId: m.id, name: m.name, userId: m.userId, percent, commission: commissionOf(amount, percent) } };
}

export async function applyIncome(groupId: string, currency: string, incomeId: string | null, p: PreparedIncome, createdById: string): Promise<{ error: string } | Done> {
  const data = { description: p.description, amount: p.amount, date: p.date, memberId: p.memberId, percent: p.percent, commission: p.commission };
  const money = (n: number) => formatMoney(n, currency);
  const tail = p.name ? `, brought in by ${p.name}${p.commission ? ` (${money(p.commission)} commission)` : ""}` : "";
  const members = p.memberId ? [p.memberId] : [];
  if (incomeId) {
    const old = await db.income.findFirst({ where: { id: incomeId, groupId } });
    if (!old) return { error: "This income was deleted." };
    await db.income.update({ where: { id: incomeId }, data });
    const change = old.amount !== p.amount ? ` (${money(old.amount)} → ${money(p.amount)})` : "";
    return { message: `edited the income "${p.description}"${change}${tail}`, members: [...members, ...(old.memberId ? [old.memberId] : [])] };
  }
  await db.income.create({ data: { ...data, groupId, createdById } });
  return { message: `added income "${p.description}" of ${money(p.amount)}${tail}`, members };
}

// ---------- Turning a group into an office ----------

/** What changes when a group becomes an office: repeating bills carry on, paid by the office instead of split between people. */
export async function officeBills(groupId: string) {
  const bills = await db.recurringBill.findMany({ where: { groupId } });
  return bills.map((b) => {
    const first = (b.payers as { memberId: string }[])[0];
    const whole = first ? [{ memberId: first.memberId, amount: b.amount }] : [];
    return db.recurringBill.update({ where: { id: b.id }, data: { payers: whole, splits: whole.map((w) => ({ ...w, input: null })), splitType: "equal" } });
  });
}
