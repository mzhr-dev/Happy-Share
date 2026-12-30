// One person's statement in a group: every expense they paid for or share in,
// every payment they sent or got, and what it all adds up to.
// Pure functions (no database), shared by the website and the app.

import { categoryOf } from "./categories";
import { formatMoney } from "./money";
import { dateFormat } from "./dates";

const monthYear = dateFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** "all" or a month like "2026-12". */
export type StatementPeriod = string;

export type StatementLine =
  | { kind: "expense"; id: string; date: string; description: string; icon: string; total: number; share: number; paid: number }
  | { kind: "sent" | "got"; id: string; date: string; other: string; amount: number; note: string | null };

export type Statement = {
  groupName: string;
  currency: string;
  memberId: string;
  memberName: string;
  period: StatementPeriod;
  periodLabel: string;
  lines: StatementLine[];
  /** Lines left off the end because there were too many to print. */
  hidden: number;
  totals: { share: number; paid: number; sent: number; got: number; net: number };
  /** Balance over all time, the same as the group page shows. */
  balanceNow: number;
  /** Short reference printed at the top. */
  number: string;
};

export const MAX_LINES = 300;

export function periodLabel(period: StatementPeriod) {
  if (period === "all") return "All time";
  const [y, m] = period.split("-").map(Number);
  return monthYear(new Date(Date.UTC(y, m - 1, 15)));
}

/** "all", or a valid month that isn't in the future; anything else gives the fallback. */
export function parsePeriod(s: string | undefined, thisMonth: string, fallback: StatementPeriod = thisMonth): StatementPeriod {
  if (s === "all") return "all";
  if (s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) && s <= thisMonth) return s;
  return fallback;
}

type ExpenseRow = {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: Date;
  fromFund?: boolean;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number }[];
};
type SettlementRow = { id: string; date: Date; amount: number; fromMemberId: string; toMemberId: string; note: string | null };

export function buildStatement(opts: {
  groupName: string;
  currency: string;
  memberId: string;
  memberName: string;
  period: StatementPeriod;
  expenses: ExpenseRow[];
  settlements: SettlementRow[];
  nameOf: (memberId: string) => string;
  balanceNow: number;
}): Statement {
  const { memberId: me } = opts;
  const lines: StatementLine[] = [];
  const totals = { share: 0, paid: 0, sent: 0, got: 0, net: 0 };

  // Old expenses paid from the removed group fund don't count towards balances, so they're left out here too.
  for (const e of opts.expenses) {
    if (e.fromFund) continue;
    const share = e.splits.filter((s) => s.memberId === me).reduce((a, s) => a + s.amount, 0);
    const paid = e.payers.filter((p) => p.memberId === me).reduce((a, p) => a + p.amount, 0);
    if (!share && !paid) continue;
    totals.share += share;
    totals.paid += paid;
    lines.push({ kind: "expense", id: e.id, date: e.date.toISOString(), description: e.description, icon: categoryOf(e.category).icon, total: e.amount, share, paid });
  }
  for (const s of opts.settlements) {
    if (s.fromMemberId === me) {
      totals.sent += s.amount;
      lines.push({ kind: "sent", id: s.id, date: s.date.toISOString(), other: opts.nameOf(s.toMemberId), amount: s.amount, note: s.note });
    } else if (s.toMemberId === me) {
      totals.got += s.amount;
      lines.push({ kind: "got", id: s.id, date: s.date.toISOString(), other: opts.nameOf(s.fromMemberId), amount: s.amount, note: s.note });
    }
  }
  // Paying for others and sending money back both raise what you're owed.
  totals.net = totals.paid - totals.share + totals.sent - totals.got;
  lines.sort((a, b) => a.date.localeCompare(b.date));
  const hidden = Math.max(0, lines.length - MAX_LINES);

  return {
    groupName: opts.groupName,
    currency: opts.currency,
    memberId: me,
    memberName: opts.memberName,
    period: opts.period,
    periodLabel: periodLabel(opts.period),
    // Keep the most recent lines when there are too many.
    lines: hidden ? lines.slice(hidden) : lines,
    hidden,
    totals,
    balanceNow: opts.balanceNow,
    number: `${me.slice(-4).toUpperCase()}-${opts.period === "all" ? "ALL" : opts.period.replace("-", "")}`,
  };
}

export const statementDate: (iso: string) => string = dateFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "gets back $12", "owes $12" or "settled up". */
export function balanceWords(n: number, currency: string) {
  return n > 0 ? `gets back ${formatMoney(n, currency)}` : n < 0 ? `owes ${formatMoney(-n, currency)}` : "settled up";
}

/** Plain-text version, for WhatsApp. */
export function statementText(s: Statement) {
  const m = (n: number) => formatMoney(n, s.currency);
  const out = [`🧾 *${s.memberName}*: ${s.groupName}`, s.periodLabel, ""];
  if (!s.lines.length) out.push("Nothing in this period.");
  for (const l of s.lines) {
    if (l.kind === "expense") out.push(`${statementDate(l.date)}  ${l.description}: share ${m(l.share)}${l.paid ? `, paid ${m(l.paid)}` : ""}`);
    else out.push(`${statementDate(l.date)}  ${l.kind === "sent" ? `Paid ${l.other}` : `Got from ${l.other}`}: ${m(l.amount)}`);
  }
  out.push(
    "",
    `Share of expenses: ${m(s.totals.share)}`,
    `Paid for expenses: ${m(s.totals.paid)}`,
    `Payments sent: ${m(s.totals.sent)}`,
    `Payments received: ${m(s.totals.got)}`,
  );
  if (s.period !== "all") out.push(`This period: ${s.memberName} ${balanceWords(s.totals.net, s.currency)}`);
  out.push(`*Balance now: ${s.memberName} ${balanceWords(s.balanceNow, s.currency)}*`);
  return out.join("\n");
}
