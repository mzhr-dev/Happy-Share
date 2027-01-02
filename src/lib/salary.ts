/**
 * Office salaries: what someone still has to be paid for a month.
 *   left = carried from earlier months + salary + commission + bonus + spent for the office
 *          - advances - deductions - their share of expenses - already paid
 * Pure functions (no database), shared by the website and the phone app.
 */

import type { Statement, StatementLine } from "./statement";

export type SalaryKind = "advance" | "spent" | "bonus" | "deduction" | "paid" | "commission" | "share";

/** sign: whether it adds to what the office still has to pay (+1) or takes off it (-1). */
export const SALARY_KINDS: Record<SalaryKind, { label: string; short: string; icon: string; sign: 1 | -1; hint: string }> = {
  advance: { label: "Advance taken", short: "Advance", icon: "💸", sign: -1, hint: "Money given early. It comes off the salary." },
  spent: { label: "Spent for the office", short: "Spent for office", icon: "🧾", sign: 1, hint: "Own or advance money used for office costs. It's added to what the office pays." },
  bonus: { label: "Bonus", short: "Bonus", icon: "🎁", sign: 1, hint: "Overtime or a gift." },
  deduction: { label: "Deduction", short: "Deduction", icon: "➖", sign: -1, hint: "Unpaid leave or damage." },
  commission: { label: "Commission", short: "Commission", icon: "📈", sign: 1, hint: "Their part of income they brought in." },
  share: { label: "Share of expenses", short: "Share of an expense", icon: "➗", sign: -1, hint: "The part of office expenses they cover." },
  paid: { label: "Salary paid", short: "Paid", icon: "✅", sign: -1, hint: "Salary handed over or sent to the bank." },
};
export const SALARY_KIND_KEYS = Object.keys(SALARY_KINDS) as SalaryKind[];
/** Worked out from income and expenses, never typed in by hand. */
export const AUTO_KINDS: SalaryKind[] = ["commission", "share"];
export const ENTRY_KINDS = SALARY_KIND_KEYS.filter((k) => !AUTO_KINDS.includes(k));
export const isSalaryKind = (k: unknown): k is SalaryKind => typeof k === "string" && k in SALARY_KINDS;
/** What someone may send in for themselves. An admin or manager approves it. */
export const ASKABLE: SalaryKind[] = ["advance", "spent"];

export type Rate = { fromMonth: string; amount: number };
export type Entry = { month: string; kind: string; amount: number };

export type SalarySheet = {
  /** null: no salary has been set for this month. */
  salary: number | null;
  advance: number;
  spent: number;
  bonus: number;
  deduction: number;
  /** Earned on income they brought in. */
  commission: number;
  /** Their part of office expenses. */
  share: number;
  paid: number;
  /** Still unpaid from earlier months (above zero), or taken in advance beyond them (below zero). */
  carried: number;
  /** Still to pay. Below zero: they've had more than they earned. */
  left: number;
};

const next = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/** The salary that counts for a month: the newest one set for that month or earlier. */
export function rateFor(rates: Rate[], month: string): number | null {
  let best: Rate | null = null;
  for (const r of rates) if (r.fromMonth <= month && (!best || r.fromMonth > best.fromMonth)) best = r;
  return best ? best.amount : null;
}

const signed = (e: Entry) => (isSalaryKind(e.kind) ? SALARY_KINDS[e.kind].sign * e.amount : 0);

export function salarySheet(rates: Rate[], entries: Entry[], month: string): SalarySheet {
  let carried = 0;
  for (const e of entries) if (e.month < month) carried += signed(e);
  const first = rates.reduce<string | null>((a, r) => (a === null || r.fromMonth < a ? r.fromMonth : a), null);
  if (first) for (let m = first; m < month; m = next(m)) carried += rateFor(rates, m) ?? 0;

  const sum = (kind: SalaryKind) => entries.reduce((a, e) => (e.month === month && e.kind === kind ? a + e.amount : a), 0);
  const salary = rateFor(rates, month);
  const s = { advance: sum("advance"), spent: sum("spent"), bonus: sum("bonus"), deduction: sum("deduction"), commission: sum("commission"), share: sum("share"), paid: sum("paid") };
  return { salary, ...s, carried, left: carried + (salary ?? 0) + s.commission + s.bonus + s.spent - s.advance - s.deduction - s.share - s.paid };
}

/** Expenses split between people, and payments between them: kept apart from pay. */
export type SharedBook = {
  balance: number;
  totals: Statement["totals"];
  /** Newest first. */
  lines: StatementLine[];
  hidden: number;
  /** The payments that would clear it. */
  transfers: { from: string; to: string; fromName: string; toName: string; amount: number }[];
};

/** The shapes the server sends (website and app). */
export type SalaryPerson = { memberId: string; name: string; active: boolean; role: string; joined: boolean; job: string; percent: number | null; /** From expenses split between people: above 0 they get money back, below 0 they owe. */ shared?: number } & SalarySheet;
export type SalaryOverview = {
  month: string;
  thisMonth: string;
  currency: string;
  groupName: string;
  people: SalaryPerson[];
  /** earned: salary, commission and bonuses, less deductions. */
  totals: { earned: number; salary: number; advance: number; paid: number; left: number };
};
export type SalaryPersonPage = {
  month: string;
  thisMonth: string;
  currency: string;
  groupName: string;
  member: { id: string; name: string; job: string; percent: number | null };
  isMe: boolean;
  meId?: string;
  manages: boolean;
  sheet: SalarySheet;
  entries: { id: string; kind: string; amount: number; date: string; note: string | null; /** Comes from an expense or income: changed there, not here. */ auto?: boolean; path?: string | null }[];
  /** Their own requests still waiting for an admin or manager. */
  waiting: { id: string; summary: string }[];
  shared?: SharedBook | null;
};
