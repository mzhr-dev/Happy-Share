import "server-only";
import { db } from "./db";
import { formatMoney, toMinor } from "./money";
import { monthKey, monthLabel, parseMonth } from "./report";
import { ASKABLE, isSalaryKind, SALARY_KINDS, salarySheet, type SalaryKind, type SalaryOverview, type SalaryPersonPage } from "./salary";

type OfficeGroup = { id: string; name: string; currency: string };

/** The month asked for, or this one. Salaries can't be opened for a month that hasn't started. */
export function salaryMonth(asked: string | undefined | null) {
  const thisMonth = monthKey(new Date());
  const m = parseMonth(asked ?? undefined);
  return { month: m && m <= thisMonth ? m : thisMonth, thisMonth };
}

/** Everyone in the office for one month. For admins and managers only. */
export async function loadSalaries(group: OfficeGroup, asked?: string | null): Promise<SalaryOverview> {
  const { month, thisMonth } = salaryMonth(asked);
  const [members, rates, entries] = await Promise.all([
    db.member.findMany({ where: { groupId: group.id }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true, active: true } }),
    db.salaryRate.findMany({ where: { groupId: group.id } }),
    db.salaryEntry.findMany({ where: { groupId: group.id, month: { lte: month } }, select: { memberId: true, month: true, kind: true, amount: true } }),
  ]);
  const people = members
    .map((m) => ({ memberId: m.id, name: m.name, active: m.active, ...salarySheet(rates.filter((r) => r.memberId === m.id), entries.filter((e) => e.memberId === m.id), month) }))
    .filter((p) => p.active || p.left !== 0);
  const sum = (pick: (p: (typeof people)[number]) => number) => people.reduce((a, p) => a + pick(p), 0);
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    people,
    totals: { salary: sum((p) => p.salary ?? 0), advance: sum((p) => p.advance), paid: sum((p) => p.paid), left: sum((p) => Math.max(0, p.left)) },
  };
}

/** One person's month. The caller checks that the viewer may see it. */
export async function loadSalaryPerson(group: OfficeGroup, memberId: string, me: { id: string }, manages: boolean, asked?: string | null): Promise<SalaryPersonPage | null> {
  const { month, thisMonth } = salaryMonth(asked);
  const [member, rates, entries, waiting] = await Promise.all([
    db.member.findFirst({ where: { id: memberId, groupId: group.id }, select: { id: true, name: true } }),
    db.salaryRate.findMany({ where: { memberId } }),
    db.salaryEntry.findMany({ where: { memberId, month: { lte: month } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    db.changeRequest.findMany({ where: { groupId: group.id, memberId, kind: "salary.create", status: "pending" }, select: { id: true, summary: true }, orderBy: { createdAt: "desc" } }),
  ]);
  if (!member) return null;
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    member,
    isMe: member.id === me.id,
    manages,
    sheet: salarySheet(rates, entries, month),
    entries: entries.filter((e) => e.month === month).map((e) => ({ id: e.id, kind: e.kind, amount: e.amount, date: e.date.toISOString(), note: e.note })),
    waiting,
  };
}

// ---------- Writing ----------

export type SalaryInput = { memberId: string; month: string; kind: string; amount: string; date: string; note: string };
export type PreparedSalary = { input: SalaryInput; memberId: string; userId: string | null; name: string; month: string; kind: SalaryKind; amount: number; date: Date; note: string | null };

export async function prepareSalary(groupId: string, input: SalaryInput): Promise<{ error: string } | { prep: PreparedSalary }> {
  if (!isSalaryKind(input.kind)) return { error: "Pick what this is for." };
  const amount = toMinor(input.amount);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount." };
  if (amount > 2_000_000_000) return { error: "That amount is too big." };
  const month = parseMonth(input.month);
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
    case "spent":
      return `noted that ${p.name} spent ${money} for the office${note}`;
    case "bonus":
      return `gave ${p.name} a bonus of ${money}${note}`;
    case "deduction":
      return `took ${money} off ${p.name}'s salary${note}`;
    case "paid":
      return `paid ${p.name} ${money} for ${monthLabel(p.month)}${note}`;
  }
}

/** The same, to the person themselves. */
export function salaryWordsToYou(p: PreparedSalary, currency: string, by: string) {
  const money = formatMoney(p.amount, currency);
  const note = p.note ? ` (${p.note})` : "";
  switch (p.kind) {
    case "advance":
      return `${by} gave you an advance of ${money}${note}`;
    case "spent":
      return `${by} noted that you spent ${money} for the office${note}`;
    case "bonus":
      return `${by} gave you a bonus of ${money}${note}`;
    case "deduction":
      return `${by} took ${money} off your salary${note}`;
    case "paid":
      return `${by} paid you ${money} for ${monthLabel(p.month)}${note}`;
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
