import "server-only";
import { db } from "./db";
import { computeBalances, computeFund, simplifyDebts } from "./balances";
import { addDueBills } from "./recurring";

/** Everything a group page needs: members, history, balances and settle-up suggestions. */
export async function loadGroupData(groupId: string) {
  await addDueBills([groupId]);
  const [members, expenses, settlements, repeatingCount, fundEntries] = await Promise.all([
    db.member.findMany({ where: { groupId }, orderBy: [{ createdAt: "asc" }, { name: "asc" }] }),
    db.expense.findMany({
      where: { groupId },
      include: { payers: true, splits: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    db.settlement.findMany({ where: { groupId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    db.recurringBill.count({ where: { groupId, active: true } }),
    db.fundEntry.findMany({ where: { groupId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
  ]);
  const balances = computeBalances(members.map((m) => m.id), expenses, settlements);
  const transfers = simplifyDebts(balances);
  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const totalSpent = expenses.reduce((a, e) => a + e.amount, 0);
  const fund = computeFund(members.map((m) => m.id), expenses, fundEntries);
  return { members, expenses, settlements, balances, transfers, nameOf, totalSpent, repeatingCount, fund, fundEntries };
}

export async function memberBalance(groupId: string, memberId: string) {
  const { balances, fund } = await loadGroupData(groupId);
  return { balance: balances.get(memberId) ?? 0, inFund: fund.positions.get(memberId) ?? 0 };
}
