// Monthly report: what a group spent in one calendar month, and on what.
// Pure functions (no database), so they are easy to test.

import { categoryOf } from "./categories";
import { formatMoney } from "./money";
import { dateFormat } from "./dates";

const monthYear = dateFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

type ExpenseRow = {
  description: string;
  amount: number;
  category: string;
  date: Date;
  fromFund?: boolean;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number }[];
};
type SettlementRow = { date: Date; amount: number };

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
  return monthYear(new Date(Date.UTC(y, m - 1, 15)));
}

export function buildMonthReport(
  month: string,
  memberIds: string[],
  allExpenses: ExpenseRow[],
  allSettlements: SettlementRow[],
) {
  const inMonth = <T extends { date: Date }>(rows: T[]) => rows.filter((r) => monthKey(r.date) === month);
  const expenses = inMonth(allExpenses);
  const settlements = inMonth(allSettlements);

  const total = expenses.reduce((a, e) => a + e.amount, 0);

  const byCat = new Map<string, number>();
  for (const e of expenses) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const categories = [...byCat]
    .map(([key, amount]) => ({ key, ...categoryOf(key), amount, percent: total ? Math.round((amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);

  // Per person: what they paid and their share of everything.
  const people = new Map(memberIds.map((id) => [id, { paid: 0, share: 0 }]));
  const get = (id: string) => {
    if (!people.has(id)) people.set(id, { paid: 0, share: 0 });
    return people.get(id)!;
  };
  for (const e of expenses) {
    for (const p of e.payers) get(p.memberId).paid += p.amount;
    for (const s of e.splits) get(s.memberId).share += s.amount;
  }

  const top = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

  return {
    month,
    count: expenses.length,
    total,
    categories,
    people: [...people].map(([memberId, v]) => ({ memberId, ...v })).filter((p) => p.paid || p.share),
    top,
    settledTotal: settlements.reduce((a, s) => a + s.amount, 0),
    settledCount: settlements.length,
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
    link: string;
    /** One member's own month instead of the whole group's. */
    own?: boolean;
  },
) {
  const m = (n: number) => formatMoney(n, opts.currency);
  const lines = [`📊 *${opts.groupName}*: ${monthLabel(r.month)}`, ""];
  if (r.count === 0) {
    lines.push("No expenses this month.");
  } else {
    lines.push(`${opts.own ? "My share" : "Total spent"}: *${m(r.total)}* (${r.count} ${r.count === 1 ? "expense" : "expenses"})`);
    lines.push("", "*By category*");
    for (const c of r.categories) lines.push(`${c.icon} ${c.label}: ${m(c.amount)} (${c.percent}%)`);
    if (!opts.own) lines.push("", "*Each person's share*");
    if (!opts.own) for (const p of [...r.people].sort((a, b) => b.share - a.share))
      if (p.share) lines.push(`• ${opts.nameOf(p.memberId)}: ${m(p.share)}${p.paid ? ` (paid ${m(p.paid)})` : ""}`);
  }
  lines.push("", "*To settle up now*");
  if (opts.transfers.length === 0) lines.push(opts.own ? "I'm settled up ✅" : "Everyone is settled up ✅");
  for (const t of opts.transfers) lines.push(`${opts.nameOf(t.from)} → ${opts.nameOf(t.to)}: ${m(t.amount)}`);
  lines.push("", `Open Paynest: ${opts.link}`);
  return lines.join("\n");
}
