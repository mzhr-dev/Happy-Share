/**
 * Office salaries: what someone still has to be paid for a month.
 *   left = carried from earlier months + salary + earnings + commission + bonus + spent for the office
 *          - advances - deductions - their part of every expense - already paid
 * Expenses split between people count too: each one's part comes off, whoever paid gets it back.
 * Pure functions (no database), shared by the website and the phone app.
 */

import type { Statement, StatementLine } from "./statement";

export type SalaryKind = "advance" | "spent" | "bonus" | "deduction" | "paid" | "commission" | "share" | "earning" | "repaid" | "received";

/** sign: whether it adds to what the office still has to pay (+1) or takes off it (-1). */
export const SALARY_KINDS: Record<SalaryKind, { label: string; short: string; icon: string; sign: 1 | -1; hint: string }> = {
  earning: { label: "Earnings", short: "Earning", icon: "💰", sign: 1, hint: "Money they earned, for a job or a sale. Their part of expenses comes off it by itself." },
  advance: { label: "Advance taken", short: "Advance", icon: "💸", sign: -1, hint: "Money given early. It comes off the salary." },
  spent: { label: "Spent for the office", short: "Spent for office", icon: "🧾", sign: 1, hint: "Own or advance money used for office costs. It's added to what the office pays." },
  bonus: { label: "Bonus", short: "Bonus", icon: "🎁", sign: 1, hint: "Overtime or a gift." },
  deduction: { label: "Deduction", short: "Deduction", icon: "➖", sign: -1, hint: "Unpaid leave or damage." },
  commission: { label: "Commission", short: "Commission", icon: "📈", sign: 1, hint: "Their part of income they brought in." },
  share: { label: "Part of expenses", short: "Share of an expense", icon: "➗", sign: -1, hint: "The part of office expenses they cover." },
  repaid: { label: "Paid back", short: "Paid back", icon: "🤝", sign: 1, hint: "Money they gave back." },
  received: { label: "Got from others", short: "Got from others", icon: "🤝", sign: -1, hint: "Money others gave them for shared expenses." },
  paid: { label: "Paid out", short: "Paid", icon: "✅", sign: -1, hint: "Pay handed over or sent to the bank." },
};
export const SALARY_KIND_KEYS = Object.keys(SALARY_KINDS) as SalaryKind[];
/** Worked out from income and expenses, never typed in by hand. */
export const AUTO_KINDS: SalaryKind[] = ["commission", "share", "repaid", "received"];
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
  /** Money earned outside a salary or commission, written down by hand. */
  earning: number;
  /** Given back by them, and got from others, for expenses split between people. */
  repaid: number;
  received: number;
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
  const s = { advance: sum("advance"), spent: sum("spent"), bonus: sum("bonus"), deduction: sum("deduction"), commission: sum("commission"), share: sum("share"), earning: sum("earning"), repaid: sum("repaid"), received: sum("received"), paid: sum("paid") };
  return { salary, ...s, carried, left: carried + (salary ?? 0) + s.earning + s.commission + s.repaid + s.bonus + s.spent - s.advance - s.deduction - s.share - s.received - s.paid };
}

/** An admin's side of expenses split between people, and payments between them. */
export type SharedBook = {
  totals: Statement["totals"];
  /** Newest first. */
  lines: StatementLine[];
  hidden: number;
};

/** The shapes the server sends (website and app). */
export type SalaryPerson = { memberId: string; name: string; active: boolean; role: string; joined: boolean; job: string; percent: number | null} & SalarySheet;
export type SalaryOverview = {
  month: string;
  thisMonth: string;
  currency: string;
  groupName: string;
  people: SalaryPerson[];
  /** earned: salary, commission and bonuses, less deductions. */
  totals: { earned: number; salary: number; advance: number; paid: number; left: number };
};
export type SalaryEntryLine = { id: string; /** The month of pay it counts for. */ month: string; kind: string; amount: number; date: string; note: string | null; /** Comes from an expense or income: changed there, not here. */ auto?: boolean; path?: string | null; /** The whole expense, when this is a part of it. */ total?: number };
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
  entries: SalaryEntryLine[];
  /** Their own requests still waiting for an admin or manager. */
  waiting: { id: string; summary: string }[];
  /** Everything before this month, newest first (only when looking at the current month). */
  earlier?: SalaryEntryLine[];
  /** An admin is the office itself: what they paid and shared, which doesn't touch anyone's pay. */
  book?: SharedBook | null;
  /** The admin someone gives money back to when they've had more than they earned. */
  payBackTo?: string | null;
};
