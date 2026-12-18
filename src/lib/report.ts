// Monthly report: what a group spent in one calendar month, and on what.
// Pure functions (no database), so they are easy to test.

import { categoryOf } from "./categories";
import { formatMoney } from "./money";

type ExpenseRow = {
  description: string;
  amount: number;
  category: string;
  date: Date;
  fromFund: boolean;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number }[];
};
type SettlementRow = { date: Date; amount: number };
type FundRow = { date: Date; amount: number; memberId: string };

/** "2026-12" for a date (UTC, like all stored dates). */
export const monthKey = (d: Date) => d.toISOString().slice(0, 7);

/** Parse "2026-12"; anything else gives null. */
export function parseMonth(s: string | undefined): string | null {
  if (!s || !/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) return null;
  return s;
}

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  return monthKey(new Date(Date.UTC(y, m - 1 + by, 15)));
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function buildMonthReport(
  month: string,
  memberIds: string[],
  allExpenses: ExpenseRow[],
  allSettlements: SettlementRow[],
  allFund: FundRow[],
) {
  const inMonth = <T extends { date: Date }>(rows: T[]) => rows.filter((r) => monthKey(r.date) === month);
  const expenses = inMonth(allExpenses);
  const settlements = inMonth(allSettlements);
  const fund = inMonth(allFund);

  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const fromFund = expenses.filter((e) => e.fromFund).reduce((a, e) => a + e.amount, 0);

  const byCat = new Map<string, number>();
  for (const e of expenses) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const categories = [...byCat]
    .map(([key, amount]) => ({ key, ...categoryOf(key), amount, percent: total ? Math.round((amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);

  // Per person: paid out of their own pocket, their share of everything, and money put into the fund.
  const people = new Map(memberIds.map((id) => [id, { paid: 0, share: 0, fundIn: 0 }]));
  const get = (id: string) => {
    if (!people.has(id)) people.set(id, { paid: 0, share: 0, fundIn: 0 });
    return people.get(id)!;
  };
  for (const e of expenses) {
    for (const p of e.payers) get(p.memberId).paid += p.amount;
    for (const s of e.splits) get(s.memberId).share += s.amount;
  }
  for (const f of fund) get(f.memberId).fundIn += f.amount;

  const top = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

  return {
    month,
    count: expenses.length,
    total,
    fromFund,
    categories,
    people: [...people].map(([memberId, v]) => ({ memberId, ...v })).filter((p) => p.paid || p.share || p.fundIn),
    top,
    settledTotal: settlements.reduce((a, s) => a + s.amount, 0),
    settledCount: settlements.length,
    fundIn: fund.filter((f) => f.amount > 0).reduce((a, f) => a + f.amount, 0),
    fundOut: -fund.filter((f) => f.amount < 0).reduce((a, f) => a + f.amount, 0),
  };
}

export type MonthReport = ReturnType<typeof buildMonthReport>;

/** A short plain-text summary for WhatsApp. */
export function reportText(
  r: MonthReport,
  opts: {
    groupName: string;
    currency: string;
    nameOf: (memberId: string) => string;
    transfers: { from: string; to: string; amount: number }[];
    fundLeft: number | null;
    link: string;
  },
) {
  const m = (n: number) => formatMoney(n, opts.currency);
  const lines = [`📊 *${opts.groupName}*: ${monthLabel(r.month)}`, ""];
  if (r.count === 0) {
    lines.push("No expenses this month.");
  } else {
    lines.push(`Total spent: *${m(r.total)}* (${r.count} ${r.count === 1 ? "expense" : "expenses"})`);
    if (r.fromFund) lines.push(`Paid from the group fund: ${m(r.fromFund)}`);
    lines.push("", "*By category*");
    for (const c of r.categories) lines.push(`${c.icon} ${c.label}: ${m(c.amount)} (${c.percent}%)`);
    lines.push("", "*Each person's share*");
    for (const p of [...r.people].sort((a, b) => b.share - a.share))
      if (p.share) lines.push(`• ${opts.nameOf(p.memberId)}: ${m(p.share)}${p.paid ? ` (paid ${m(p.paid)})` : ""}`);
  }
  if (r.fundIn || r.fundOut || opts.fundLeft) {
    lines.push("", `💰 Fund: ${m(r.fundIn)} added this month${r.fundOut ? `, ${m(r.fundOut)} taken out` : ""}. ${opts.fundLeft !== null ? `Left now: ${m(opts.fundLeft)}` : ""}`.trimEnd());
  }
  lines.push("", "*To settle up now*");
  if (opts.transfers.length === 0) lines.push("Everyone is settled up ✅");
  for (const t of opts.transfers) lines.push(`${opts.nameOf(t.from)} → ${opts.nameOf(t.to)}: ${m(t.amount)}`);
  lines.push("", `Open Hisaab: ${opts.link}`);
  return lines.join("\n");
}
