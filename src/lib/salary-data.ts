import "server-only";
import { db } from "./db";
import { isOfficeStyle } from "./privacy";
import { formatMoney, toMinor } from "./money";
import { monthKey, monthLabel, parseMonth, shiftMonth } from "./report";
import { earned } from "./office";
import { ASKABLE, ENTRY_KINDS, isSalaryKind, SALARY_KINDS, salarySheet, type SalaryEntryLine, type SalaryKind, type SalaryOverview, type SalaryPersonPage, type SharedBook } from "./salary";
import { loadStatement } from "./statement-data";

type OfficeGroup = { id: string; name: string; currency: string };

/** An admin's side of expenses split between people. Null if there never was one. */
async function loadBook(group: OfficeGroup, memberId: string): Promise<SharedBook | null> {
  const data = await loadStatement({ ...group, kind: "office" }, memberId, "all", null);
  if (!data?.statement.lines.length) return null;
  const s = data.statement;
  return { totals: s.totals, lines: [...s.lines].reverse(), hidden: s.hidden };
}

/** The month asked for, or this one. Salaries can't be opened for a month that hasn't started. */
export function salaryMonth(asked: string | undefined | null) {
  const thisMonth = monthKey(new Date());
  const m = parseMonth(asked ?? undefined);
  return { month: m && m <= thisMonth ? m : thisMonth, thisMonth };
}

/**
 * What income and expenses add to people's pay, up to and including a month: commission they earned,
 * their part of office expenses, and what they paid for with their own money. Expenses split between
 * people and payments between them count the same way, so there is one number for each person.
 * An admin is the office itself there: what an admin paid or shared is an office cost, not their pay.
 */
export async function autoEntries(groupId: string, month: string, memberId?: string) {
  const before = { lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`) };
  const member = memberId ? { id: memberId } : {};
  const person = { ...member, role: { not: "admin" } };
  const split = { groupId, date: before, fromFund: false, ownMoney: false };
  const expense = { select: { id: true, description: true, amount: true, date: true, createdAt: true, payers: { select: { memberId: true } }, splits: { select: { memberId: true } } } };
  const ends = { from: { select: { role: true, name: true } }, to: { select: { role: true, name: true } } };
  const [incomes, shares, own, splits, payers, payments] = await Promise.all([
    db.income.findMany({ where: { groupId, date: before, commission: { gt: 0 }, memberId: memberId ?? { not: null } } }),
    db.staffShare.findMany({ where: { memberId, expense: { groupId, date: before } }, include: { expense: { select: { id: true, description: true, date: true, createdAt: true } } } }),
    db.expense.findMany({ where: { groupId, date: before, ownMoney: true, ...(memberId ? { payers: { some: { memberId } } } : {}) }, include: { payers: { select: { memberId: true } } } }),
    db.expenseSplit.findMany({ where: { amount: { gt: 0 }, member: person, expense: split }, include: { expense } }),
    db.expensePayer.findMany({ where: { amount: { gt: 0 }, member: person, expense: split }, include: { expense } }),
    db.settlement.findMany({ where: { groupId, date: before, ...(memberId ? { OR: [{ fromMemberId: memberId }, { toMemberId: memberId }] } : {}) }, include: ends }),
  ]);
  const between = <T extends { expense: { payers: { memberId: string }[]; splits: { memberId: string }[] } }>(rows: T[]) => rows.filter((x) => !isOfficeStyle("office", x.expense));
  const entry = (id: string, who: string, kind: SalaryKind, amount: number, date: Date, at: Date, note: string | null, path: string | null, total?: number) => ({ id, memberId: who, month: monthKey(date), kind: kind as string, amount, date, createdAt: at, note, path, auto: true, total });
  return [
    ...incomes.map((i) => entry(i.id, i.memberId!, "commission", i.commission, i.date, i.createdAt, `${i.percent ?? 0}% of ${i.description}`, `/groups/${groupId}/income/${i.id}`)),
    ...shares.map((s) => entry(s.id, s.memberId, "share", s.amount, s.expense.date, s.expense.createdAt, s.expense.description, `/groups/${groupId}/expenses/${s.expense.id}`)),
    ...own.flatMap((e) => e.payers.slice(0, 1).map((p) => entry(e.id, p.memberId, "spent", e.amount, e.date, e.createdAt, e.description, `/groups/${groupId}/expenses/${e.id}`))),
    ...between(splits).map((x) => entry(x.id, x.memberId, "share", x.amount, x.expense.date, x.expense.createdAt, x.expense.description, `/groups/${groupId}/expenses/${x.expense.id}`, x.expense.amount)),
    ...between(payers).map((x) => entry(x.id, x.memberId, "spent", x.amount, x.expense.date, x.expense.createdAt, x.expense.description, `/groups/${groupId}/expenses/${x.expense.id}`)),
    ...payments.flatMap((p) => [
      ...(p.from.role !== "admin" && (!memberId || p.fromMemberId === memberId) ? [entry(p.id, p.fromMemberId, "repaid", p.amount, p.date, p.createdAt, `To ${p.to.name}${p.note ? `, ${p.note}` : ""}`, null)] : []),
      ...(p.to.role !== "admin" && (!memberId || p.toMemberId === memberId) ? [entry(p.id, p.toMemberId, "received", p.amount, p.date, p.createdAt, `From ${p.from.name}${p.note ? `, ${p.note}` : ""}`, null)] : []),
    ]),
  ];
}

/** Everyone in the office for one month. For admins and managers only. */
export async function loadSalaries(group: OfficeGroup, asked?: string | null): Promise<SalaryOverview> {
  const { month, thisMonth } = salaryMonth(asked);
  const [members, rates, typed, auto] = await Promise.all([
    db.member.findMany({ where: { groupId: group.id }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true, active: true, role: true, userId: true, job: true, commissionPercent: true } }),
    db.salaryRate.findMany({ where: { groupId: group.id } }),
    db.salaryEntry.findMany({ where: { groupId: group.id, month: { lte: month } }, select: { memberId: true, month: true, kind: true, amount: true } }),
    autoEntries(group.id, month),
  ]);
  const entries = [...typed, ...auto];
  const people = members
    .map((m) => ({ memberId: m.id, name: m.name, active: m.active, role: m.role, joined: !!m.userId, job: m.job, percent: m.commissionPercent, ...salarySheet(rates.filter((r) => r.memberId === m.id), entries.filter((e) => e.memberId === m.id), month) }))
    .filter((p) => p.active || p.left !== 0);
  const sum = (pick: (p: (typeof people)[number]) => number) => people.reduce((a, p) => a + pick(p), 0);
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    people,
    totals: { earned: sum(earned), salary: sum((p) => p.salary ?? 0), advance: sum((p) => p.advance), paid: sum((p) => p.paid), left: sum((p) => Math.max(0, p.left)) },
  };
}

/** One person's month. The caller checks that the viewer may see it. */
export async function loadSalaryPerson(group: OfficeGroup, memberId: string, me: { id: string; userId?: string | null }, manages: boolean, asked?: string | null): Promise<SalaryPersonPage | null> {
  const { month, thisMonth } = salaryMonth(asked);
  const [member, rates, typed, auto, waiting, admins] = await Promise.all([
    db.member.findFirst({ where: { id: memberId, groupId: group.id }, select: { id: true, name: true, job: true, commissionPercent: true, role: true } }),
    db.salaryRate.findMany({ where: { memberId } }),
    db.salaryEntry.findMany({ where: { memberId, month: { lte: month } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    autoEntries(group.id, month, memberId),
    db.changeRequest.findMany({ where: { groupId: group.id, memberId, kind: { in: ["salary.create", "income.create"] }, status: "pending" }, select: { id: true, summary: true }, orderBy: { createdAt: "desc" } }),
    db.member.findMany({ where: { groupId: group.id, role: "admin", active: true }, orderBy: { createdAt: "asc" }, select: { id: true } }),
  ]);
  if (!member) return null;
  const entries = [...typed.map((e) => ({ ...e, auto: false, path: null, total: undefined })), ...auto].sort((a, b) => b.date.getTime() - a.date.getTime() || b.createdAt.getTime() - a.createdAt.getTime());
  const line = (e: (typeof entries)[number]): SalaryEntryLine => ({ id: e.id, month: e.month, kind: e.kind, amount: e.amount, date: e.date.toISOString(), note: e.note, auto: e.auto, path: e.kind === "commission" && !manages ? null : e.path, total: e.total });
  const isAdmin = member.role === "admin";
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    member: { id: member.id, name: member.name, job: member.job, percent: member.commissionPercent },
    isMe: member.id === me.id,
    meId: me.id,
    manages,
    sheet: salarySheet(rates, entries, month),
    entries: entries.filter((e) => e.month === month).map(line),
    earlier: month === thisMonth ? entries.filter((e) => e.month < month).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 300).map(line) : [],
    waiting,
    book: isAdmin ? await loadBook(group, memberId) : null,
    payBackTo: isAdmin ? null : ((admins.find((a) => a.id === me.id) ?? admins[0])?.id ?? null),
  };
}

// ---------- Writing ----------

export type SalaryInput = { memberId: string; month: string; kind: string; amount: string; date: string; note: string };
export type PreparedSalary = { input: SalaryInput; memberId: string; userId: string | null; name: string; month: string; kind: SalaryKind; amount: number; date: Date; note: string | null };

export async function prepareSalary(groupId: string, input: SalaryInput): Promise<{ error: string } | { prep: PreparedSalary }> {
  if (!isSalaryKind(input.kind) || !ENTRY_KINDS.includes(input.kind)) return { error: "Pick what this is for." };
  const amount = toMinor(input.amount);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount." };
  if (amount > 2_000_000_000) return { error: "That amount is too big." };
  // Earnings belong to the month they were earned in, whichever month is open.
  const month = parseMonth(input.kind === "earning" ? String(input.date).slice(0, 7) : input.month);
  if (!month || month > monthKey(new Date())) return { error: "Pick a month that has started." };
  const date = new Date(`${input.date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(date.getTime())) return { error: "Pick a date." };
  const member = await db.member.findFirst({ where: { id: input.memberId, groupId }, select: { id: true, name: true, userId: true } });
  if (!member) return { error: "This person isn't in the group any more." };
  return { prep: { input, memberId: member.id, userId: member.userId, name: member.name, month, kind: input.kind, amount, date, note: String(input.note ?? "").trim().slice(0, 120) || null } };
}

/** Words for the history, as "Ali …". */
export function salaryWords(p: PreparedSalary, currency: string) {
  const money = formatMoney(p.amount, currency);
  const note = p.note ? ` (${p.note})` : "";
  switch (p.kind) {
    case "advance":
      return `gave ${p.name} an advance of ${money}${note}`;
    case "earning":
      return `wrote down that ${p.name} earned ${money}${note}`;
    case "spent":
      return `noted that ${p.name} spent ${money} for the office${note}`;
    case "bonus":
      return `gave ${p.name} a bonus of ${money}${note}`;
    case "deduction":
      return `took ${money} off ${p.name}'s salary${note}`;
    case "paid":
      return `paid ${p.name} ${money} for ${monthLabel(p.month)}${note}`;
    default:
      return `changed ${p.name}'s pay by ${money}${note}`;
  }
}

/** The same, to the person themselves. */
export function salaryWordsToYou(p: PreparedSalary, currency: string, by: string) {
  const money = formatMoney(p.amount, currency);
  const note = p.note ? ` (${p.note})` : "";
  switch (p.kind) {
    case "advance":
      return `${by} gave you an advance of ${money}${note}`;
    case "earning":
      return `${by} wrote down that you earned ${money}${note}`;
    case "spent":
      return `${by} noted that you spent ${money} for the office${note}`;
    case "bonus":
      return `${by} gave you a bonus of ${money}${note}`;
    case "deduction":
      return `${by} took ${money} off your salary${note}`;
    case "paid":
      return `${by} paid you ${money} for ${monthLabel(p.month)}${note}`;
    default:
      return `${by} changed your pay by ${money}${note}`;
  }
}

export const salaryRequestSummary = (p: PreparedSalary, currency: string) =>
  p.kind === "advance" ? `Advance of ${formatMoney(p.amount, currency)}${p.note ? `: ${p.note}` : ""}` : `Spent ${formatMoney(p.amount, currency)} for the office${p.note ? `: ${p.note}` : ""}`;

export const mayAsk = (kind: string) => ASKABLE.includes(kind as SalaryKind);

export async function applySalary(groupId: string, currency: string, p: PreparedSalary, createdById: string) {
  await db.salaryEntry.create({ data: { groupId, memberId: p.memberId, month: p.month, kind: p.kind, amount: p.amount, date: p.date, note: p.note, createdById } });
  return { message: salaryWords(p, currency), members: [p.memberId] };
}

export const entryLabel = (kind: string) => (isSalaryKind(kind) ? SALARY_KINDS[kind].label : kind);
