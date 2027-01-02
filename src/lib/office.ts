/**
 * The office ledger: money in (income), money out (expenses) and what staff earn.
 *   left this month = income - expenses the office pays itself - what staff earned
 * Staff pay counts when it's earned, so handing over a salary or an advance changes what's still
 * to pay, not what's left. Pure functions (no database), shared by the website and the phone app.
 */
import { categoryOf } from "./categories";
import { dateFormat } from "./dates";
import { formatMoney } from "./money";
import { monthLabel } from "./report";
import { SALARY_KIND_KEYS, SALARY_KINDS, type SalaryEntryLine, type SalaryPersonPage, type SalarySheet } from "./salary";
import { allocate } from "./split";

/** What the office part of an expense form sends. */
export type OfficeInput = {
  /** true: the payer used their own money and gets it back with their pay. false: the office paid. */
  ownMoney: boolean;
  /** How much of it staff cover together, 0 to 100. */
  percent: number;
  /** Who covers it, in equal parts. */
  members: string[];
};
export type StaffPart = { memberId: string; amount: number };

/** What each ticked person covers. The parts always add up to exactly that percentage of the total. */
export function staffParts(total: number, percent: number, members: string[]): StaffPart[] {
  const covered = Math.round((total * Math.min(100, Math.max(0, percent))) / 100);
  if (covered <= 0 || members.length === 0) return [];
  const parts = allocate(covered, members.map(() => 1));
  return members.map((memberId, i) => ({ memberId, amount: parts[i]! })).filter((p) => p.amount > 0);
}

export const commissionOf = (amount: number, percent: number | null | undefined) => (percent ? Math.round((amount * percent) / 100) : 0);

/** "12.5" -> 12.5. Null for anything that isn't a percentage between 0 and 100. */
export function toPercent(s: string): number | null {
  const t = s.trim().replace(",", ".").replace(/%$/, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n <= 100 ? n : null;
}

// ---------- How someone is paid ----------

export type PayType = "salary" | "commission" | "both" | "none";
export const PAY_TYPES: { key: PayType; label: string; hint: string }[] = [
  { key: "salary", label: "Salary", hint: "The same amount every month." },
  { key: "commission", label: "Commission", hint: "A percentage of the income they bring in." },
  { key: "both", label: "Salary + commission", hint: "A monthly amount, plus a percentage of the income they bring in." },
  { key: "none", label: "No pay", hint: "For owners and helpers. They can still cover part of an expense." },
];
export const payTypeOf = (salary: number | null | undefined, percent: number | null | undefined): PayType =>
  salary ? (percent != null ? "both" : "salary") : percent != null ? "commission" : "none";

/** "€1,200 a month + 5% commission" */
export function payWords(salary: number | null | undefined, percent: number | null | undefined, currency: string, short = false) {
  const parts = [salary ? `${formatMoney(salary, currency)} a month` : "", percent != null ? `${percent}%${short && salary ? "" : " commission"}` : ""].filter(Boolean);
  return parts.length ? parts.join(" + ") : "No pay set";
}

/** Under a name in the staff list: "Sales, €1,000 a month + 10%" */
export function staffLine(p: { job?: string; role?: string; salary: number | null; percent?: number | null }, roleName: string, currency: string) {
  const who = p.job || (p.role && p.role !== "member" ? roleName : "");
  const pay = payWords(p.salary, p.percent, currency, true);
  return who ? `${who}, ${pay.replace(/^No/, "no")}` : pay;
}

// ---------- The ledger ----------

export type LedgerRow = {
  id: string;
  type: "income" | "expense" | "pay";
  icon: string;
  title: string;
  sub: string;
  amount: number;
  /** Part of an expense that comes off staff pay. */
  staff: number;
  day: string; // 2027-01-02
  at: string; // when it was added, for the order within a day
  path: string | null;
  repeating?: boolean;
  /** Money between two people: neither in nor out for the office. */
  between?: boolean;
};
export type LedgerDay = { day: string; income: number; expenses: number; rows: LedgerRow[] };
export type LedgerTotals = { income: number; expenses: number; staff: number; pay: number; left: number; toPay: number };
export type Ledger = {
  month: string;
  thisMonth: string;
  currency: string;
  groupName: string;
  manages: boolean;
  /** Nothing was ever written down here: show how to start. */
  fresh: boolean;
  staffCount: number;
  /** For admins and managers. */
  totals: LedgerTotals | null;
  categories: { key: string; label: string; icon: string; amount: number; percent: number }[];
  /** This month, and on the current month the book goes on with the latest days before it. */
  days: LedgerDay[];
  /** A month with more lines than shown here, when the earlier days were cut off. */
  more?: string | null;
  /** The viewer's own pay this month. */
  mine: { memberId: string; salary: number | null; percent: number | null; sheet: SalarySheet } | null;
};

/** Rows by day, newest first, with what the day's lines add up to. Pay rows don't count in a day's totals: staff pay is counted when it's earned. */
export function ledgerDays(rows: LedgerRow[]): LedgerDay[] {
  const days = new Map<string, LedgerDay>();
  for (const r of [...rows].sort((a, b) => b.day.localeCompare(a.day) || b.at.localeCompare(a.at))) {
    const d = days.get(r.day) ?? { day: r.day, income: 0, expenses: 0, rows: [] };
    if (r.type === "income") d.income += r.amount;
    if (r.type === "expense") d.expenses += r.amount;
    d.rows.push(r);
    days.set(r.day, d);
  }
  return [...days.values()];
}

/** The newest whole days that fit in about `limit` lines, and the month to open for the rest. */
export function latestDays(days: LedgerDay[], limit: number, cut: boolean): { days: LedgerDay[]; more: string | null } {
  const out: LedgerDay[] = [];
  let n = 0;
  for (const d of days) {
    if (n >= limit) break;
    out.push(d);
    n += d.rows.length;
  }
  return { days: out, more: cut || out.length < days.length ? (out.at(-1)?.day.slice(0, 7) ?? null) : null };
}

/** An expense split between people, in a few words. `mine`: the viewer's own part, for someone who sees only that. */
export function splitWords(payers: string[], people: string[], mine: string | null) {
  const paid = payers.length === 0 ? "Paid from the group fund" : `${payers.length === 1 ? payers[0] : `${payers.length} people`} paid`;
  if (mine !== null) return `${paid}, your part ${mine}`;
  return people.length === 1 ? `${paid}, for ${people[0] === "You" ? "you" : people[0]}` : `${paid}, split between ${people.length}`;
}

/** What staff earned in a month: salary, earnings, commission and bonuses, less deductions. */
export const earned = (s: SalarySheet) => (s.salary ?? 0) + s.earning + s.commission + s.bonus - s.deduction;

export function ledgerTotals(rows: LedgerRow[], sheets: SalarySheet[]): LedgerTotals {
  const sum = (type: LedgerRow["type"], pick: (r: LedgerRow) => number) => rows.reduce((a, r) => (r.type === type ? a + pick(r) : a), 0);
  const income = sum("income", (r) => r.amount);
  const staff = sum("expense", (r) => r.staff);
  const expenses = sum("expense", (r) => r.amount) - staff;
  const pay = sheets.reduce((a, s) => a + earned(s), 0);
  return { income, expenses, staff, pay, left: income - expenses - pay, toPay: sheets.reduce((a, s) => a + Math.max(0, s.left), 0) };
}

export function ledgerCategories(list: { category: string; amount: number }[]) {
  const by = new Map<string, number>();
  for (const e of list) by.set(e.category, (by.get(e.category) ?? 0) + e.amount);
  const total = list.reduce((a, e) => a + e.amount, 0);
  return [...by].map(([key, amount]) => ({ key, label: categoryOf(key).label, icon: categoryOf(key).icon, amount, percent: total ? Math.round((amount / total) * 100) : 0 })).sort((a, b) => b.amount - a.amount);
}

/** The big number of a month: what's left, or just what was spent when no income was written down. */
export function headline(t: LedgerTotals): { label: string; amount: number; bad: boolean } {
  if (!t.income) return { label: "Spent, with staff pay", amount: t.expenses + t.pay, bad: false };
  return t.left < 0 ? { label: "Short by", amount: -t.left, bad: true } : { label: "Left after everything", amount: t.left, bad: false };
}

const dayFmt = dateFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
/** "Today", "Yesterday", "Monday 4 Jan" */
export function dayLabel(day: string, today: string) {
  if (day === today) return "Today";
  const y = new Date(`${today}T12:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  return day === y.toISOString().slice(0, 10) ? "Yesterday" : dayFmt(`${day}T12:00:00Z`).replace(",", "");
}

/** The month in a few lines, to share. */
export function ledgerText(l: Ledger, people: { name: string; left: number }[] = []) {
  const m = (n: number) => formatMoney(n, l.currency);
  const t = l.totals;
  if (!t) return "";
  const owed = people.filter((p) => p.left > 0);
  return [
    `📒 *${l.groupName}*: ${monthLabel(l.month)}`,
    "",
    `Money in: ${m(t.income)}`,
    `Expenses: ${m(t.expenses)}${t.staff ? ` (staff cover ${m(t.staff)} more)` : ""}`,
    `Staff pay: ${m(t.pay)}`,
    `*${headline(t).label}: ${m(headline(t).amount)}*`,
    ...(l.categories.length ? ["", "*Where it went*", ...l.categories.map((c) => `${c.icon} ${c.label}: ${m(c.amount)}`)] : []),
    ...(owed.length ? ["", "*Still to pay*", ...owed.map((p) => `• ${p.name}: ${m(p.left)}`)] : []),
  ].join("\n");
}

// ---------- One person's pay ----------

/** How a person's pay adds up: what comes in first, then what comes off. */
export function payLines(s: SalarySheet) {
  const lines = [
    { label: "From earlier months", value: s.carried },
    { label: "Salary", value: s.salary ?? 0 },
    ...SALARY_KIND_KEYS.map((k) => ({ label: SALARY_KINDS[k].label, value: SALARY_KINDS[k].sign * (s[k] ?? 0) })),
  ].filter((l) => l.value !== 0);
  return [...lines.filter((l) => l.value > 0), ...lines.filter((l) => l.value < 0)];
}

/** The words over the big number. */
export function payHead(s: SalarySheet, own: boolean) {
  if (s.left < 0) return own ? "You owe the office" : "Owes the office";
  if (s.left === 0 && s.paid) return "All paid";
  return own ? "Still to get" : "Left to pay";
}

const shortDay = dateFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** One line of someone's pay: an expense goes by its own name, anything else by what it is. */
export function entryWords(e: SalaryEntryLine, own: boolean, currency: string) {
  const k = e.kind in SALARY_KINDS ? SALARY_KINDS[e.kind as keyof typeof SALARY_KINDS] : null;
  const day = shortDay(new Date(e.date));
  const label = k?.label ?? e.kind;
  const plus = (k?.sign ?? 1) > 0;
  if (e.auto && e.note && e.kind === "share") return { icon: "🧾", plus, title: e.note, sub: `${day}, ${own ? "your" : "their"} part${e.total ? ` of ${formatMoney(e.total, currency)}` : ""}` };
  if (e.auto && e.note && e.kind === "spent") return { icon: "🧾", plus, title: e.note, sub: `${day}, ${own ? "you" : "they"} paid for it` };
  if (e.kind === "earning") return { icon: k!.icon, plus, title: e.note || "Earning", sub: `${day}, earned` };
  return { icon: k?.icon ?? "💼", plus, title: label, sub: `${day}${e.note ? `: ${e.note}` : ""}` };
}

/** Earlier lines by month, newest first. */
export function byMonth(lines: SalaryEntryLine[]) {
  const out: { month: string; lines: SalaryEntryLine[] }[] = [];
  for (const l of lines) {
    if (out.at(-1)?.month === l.month) out.at(-1)!.lines.push(l);
    else out.push({ month: l.month, lines: [l] });
  }
  return out;
}

/** Someone's month in a few lines, to share with them. */
export function payslipText(d: SalaryPersonPage) {
  const m = (n: number) => `${n < 0 ? "− " : ""}${formatMoney(Math.abs(n), d.currency)}`;
  const lines = [...d.entries, ...(d.earlier ?? [])].slice(0, 60);
  return [
    `💼 *${d.member.name}*, ${d.groupName}: ${monthLabel(d.month)}`,
    "",
    ...payLines(d.sheet).map((l) => `${l.label}: ${m(l.value)}`),
    `*${payHead(d.sheet, false)}: ${formatMoney(Math.abs(d.sheet.left), d.currency)}*`,
    ...(lines.length ? ["", ...lines.map((e) => { const w = entryWords(e, false, d.currency); return `${w.plus ? "+" : "−"} ${formatMoney(e.amount, d.currency)} ${w.title} (${w.sub})`; })] : []),
  ].join("\n");
}

// ---------- Repeating expenses ----------

/** About how much repeating expenses come to in a month. */
export const monthlyCost = (bills: { amount: number; frequency: string; active: boolean }[]) =>
  Math.round(bills.reduce((a, b) => (b.active ? a + b.amount * (b.frequency === "daily" ? 365 / 12 : b.frequency === "weekly" ? 52 / 12 : 1) : a), 0));
