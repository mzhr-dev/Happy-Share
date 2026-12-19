import "server-only";
import { cache } from "react";
import { db } from "./db";
import { balancesFromTotals, simplifyDebts, type MemberTotals } from "./balances";
import { addDueBills } from "./recurring";
import { isDue } from "./schedule";

/**
 * Repeating bills are added lazily when someone opens a page. Checking costs one
 * small query, so it runs at the same time as the page's own queries; only when
 * a bill really is due do we add it and load the page data again.
 */
export async function withDueBills<T>(groupIds: string[], load: () => Promise<T>): Promise<T> {
  if (groupIds.length === 0) return load();
  const soon = new Date(Date.now() + 12 * 60 * 60 * 1000);
  const [bills, data] = await Promise.all([
    db.recurringBill.findMany({
      where: { groupId: { in: groupIds }, active: true, nextDate: { lte: soon } },
      select: { nextDate: true },
    }),
    load(),
  ]);
  if (!bills.some((b) => isDue(b.nextDate))) return data;
  await addDueBills(groupIds);
  return load();
}

/** Per-person totals, added up by the database instead of loading every expense. */
export async function memberTotals(where: { groupId: string } | { memberIds: string[] }) {
  const exp = "groupId" in where ? { groupId: where.groupId, fromFund: false } : { fromFund: false };
  const ids = "memberIds" in where ? { in: where.memberIds } : undefined;
  const settleScope = "groupId" in where ? { groupId: where.groupId } : {};
  const [paid, share, sent, received] = await Promise.all([
    db.expensePayer.groupBy({ by: ["memberId"], where: { memberId: ids, expense: exp }, _sum: { amount: true } }),
    db.expenseSplit.groupBy({ by: ["memberId"], where: { memberId: ids, expense: exp }, _sum: { amount: true } }),
    db.settlement.groupBy({ by: ["fromMemberId"], where: { ...settleScope, fromMemberId: ids }, _sum: { amount: true } }),
    db.settlement.groupBy({ by: ["toMemberId"], where: { ...settleScope, toMemberId: ids }, _sum: { amount: true } }),
  ]);
  const totals: MemberTotals = {
    paid: new Map(paid.map((r) => [r.memberId, r._sum.amount ?? 0])),
    share: new Map(share.map((r) => [r.memberId, r._sum.amount ?? 0])),
    sent: new Map(sent.map((r) => [r.fromMemberId, r._sum.amount ?? 0])),
    received: new Map(received.map((r) => [r.toMemberId, r._sum.amount ?? 0])),
  };
  return totals;
}

async function summaryQueries(groupId: string) {
  const [members, totals, spent, repeatingCount] = await Promise.all([
    db.member.findMany({ where: { groupId }, orderBy: [{ createdAt: "asc" }, { name: "asc" }] }),
    memberTotals({ groupId }),
    db.expense.aggregate({ where: { groupId }, _sum: { amount: true }, _count: true }),
    db.recurringBill.count({ where: { groupId, active: true } }),
  ]);
  const balances = balancesFromTotals(members.map((m) => m.id), totals);
  return {
    members,
    balances,
    transfers: simplifyDebts(balances),
    nameOf: new Map(members.map((m) => [m.id, m.name])),
    totalSpent: spent._sum.amount ?? 0,
    expenseCount: spent._count,
    repeatingCount,
  };
}

/** Members, balances and settle-up suggestions (no expense list). */
export const loadGroupSummary = cache((groupId: string) => withDueBills([groupId], () => summaryQueries(groupId)));

/** The group page: the summary plus the most recent expenses and payments. */
export async function loadGroupPage(groupId: string, limit: number) {
  return withDueBills([groupId], async () => {
    const [summary, expenses, settlements] = await Promise.all([
      summaryQueries(groupId),
      db.expense.findMany({
        where: { groupId },
        include: { payers: true, splits: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: limit + 1,
      }),
      db.settlement.findMany({ where: { groupId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: limit + 1 }),
    ]);
    const hasMore = expenses.length > limit || settlements.length > limit;
    return { ...summary, expenses: expenses.slice(0, limit), settlements: settlements.slice(0, limit), hasMore };
  });
}

export async function memberBalance(groupId: string, memberId: string) {
  const totals = await memberTotals({ groupId });
  return balancesFromTotals([memberId], totals).get(memberId) ?? 0;
}
