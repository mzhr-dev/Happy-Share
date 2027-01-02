import "server-only";
import { cache } from "react";
import { db } from "./db";
import { balancesFromTotals, simplifyDebts, type MemberTotals } from "./balances";
import { addDueBills } from "./recurring";
import { expenseWhere, paymentWhere, seesBill, trimExpense, type Viewer } from "./privacy";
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

async function summaryQueries(groupId: string, viewer: Viewer) {
  const [members, totals, spent, mine, bills] = await Promise.all([
    db.member.findMany({ where: { groupId }, orderBy: [{ createdAt: "asc" }, { name: "asc" }] }),
    memberTotals({ groupId }),
    db.expense.aggregate({ where: { groupId, ...expenseWhere(viewer) }, _sum: { amount: true }, _count: true }),
    viewer ? db.expenseSplit.aggregate({ where: { memberId: viewer.memberId, expense: { groupId } }, _sum: { amount: true } }) : null,
    db.recurringBill.findMany({ where: { groupId, active: true }, select: { payers: true, splits: true, staffShares: true, createdById: true } }),
  ]);
  const balances = balancesFromTotals(members.map((m) => m.id), totals);
  const transfers = simplifyDebts(balances);
  return {
    members,
    // A member gets only their own balance, and only the payments to or from them.
    balances: viewer ? new Map([[viewer.memberId, balances.get(viewer.memberId) ?? 0]]) : balances,
    transfers: viewer ? transfers.filter((t) => t.from === viewer.memberId || t.to === viewer.memberId) : transfers,
    nameOf: new Map(members.map((m) => [m.id, m.name])),
    totalSpent: (mine ?? spent)._sum.amount ?? 0,
    expenseCount: spent._count,
    repeatingCount: bills.filter((b) => seesBill(viewer, b)).length,
  };
}

const summaryOnce = cache((groupId: string, memberId: string | null, userId: string) =>
  withDueBills([groupId], () => summaryQueries(groupId, memberId ? { memberId, userId } : null)),
);
/** Members, balances and settle-up suggestions (no expense list), as far as this person may see them. */
export const loadGroupSummary = (groupId: string, viewer: Viewer) => summaryOnce(groupId, viewer?.memberId ?? null, viewer?.userId ?? "");

/** The group page: the summary plus the most recent expenses and payments this person may see. */
export async function loadGroupPage(groupId: string, limit: number, viewer: Viewer) {
  return withDueBills([groupId], async () => {
    const [summary, expenses, settlements] = await Promise.all([
      summaryQueries(groupId, viewer),
      db.expense.findMany({
        where: { groupId, ...expenseWhere(viewer) },
        include: { payers: true, splits: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: limit + 1,
      }),
      db.settlement.findMany({ where: { groupId, ...paymentWhere(viewer) }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: limit + 1 }),
    ]);
    const hasMore = expenses.length > limit || settlements.length > limit;
    return { ...summary, expenses: expenses.slice(0, limit).map((e) => trimExpense(e, viewer)), settlements: settlements.slice(0, limit), hasMore };
  });
}

export async function memberBalance(groupId: string, memberId: string) {
  const totals = await memberTotals({ groupId });
  return balancesFromTotals([memberId], totals).get(memberId) ?? 0;
}
