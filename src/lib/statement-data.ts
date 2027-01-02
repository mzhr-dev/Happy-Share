import "server-only";
import { db } from "./db";
import { loadGroupSummary } from "./group-data";
import { isOfficeStyle, type Viewer } from "./privacy";
import { buildStatement, type StatementPeriod } from "./statement";

/** One member's statement for a month ("2026-12") or "all". Null if they aren't in this group, or the viewer may only see their own. */
export async function loadStatement(group: { id: string; name: string; currency: string; kind?: string }, memberId: string, period: StatementPeriod, viewer: Viewer) {
  if (viewer && viewer.memberId !== memberId) return null;
  const range =
    period === "all"
      ? {}
      : (() => {
          const [y, m] = period.split("-").map(Number);
          return { date: { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) } };
        })();
  const [summary, expenses, settlements] = await Promise.all([
    loadGroupSummary(group.id, viewer),
    db.expense.findMany({
      where: { groupId: group.id, ...range, OR: [{ payers: { some: { memberId } } }, { splits: { some: { memberId } } }] },
      include: { payers: true, splits: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    db.settlement.findMany({
      where: { groupId: group.id, ...range, OR: [{ fromMemberId: memberId }, { toMemberId: memberId }] },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  const member = summary.members.find((m) => m.id === memberId);
  if (!member) return null;
  return {
    statement: buildStatement({
      groupName: group.name,
      currency: group.currency,
      memberId,
      memberName: member.name,
      period,
      // What the office paid itself isn't between people: that's in the ledger.
      expenses: expenses.filter((e) => !isOfficeStyle(group.kind ?? "", e)),
      settlements,
      nameOf: (id) => summary.nameOf.get(id) ?? "Someone",
      balanceNow: summary.balances.get(memberId) ?? 0,
    }),
    transfers: summary.transfers.filter((t) => t.from === memberId || t.to === memberId).map((t) => ({ from: t.from, to: t.to, amount: t.amount, fromName: summary.nameOf.get(t.from) ?? "Someone", toName: summary.nameOf.get(t.to) ?? "Someone" })),
    // For the "whose statement" picker.
    people: summary.members
      .filter((m) => !viewer || m.id === memberId)
      .filter((m) => m.active || (summary.balances.get(m.id) ?? 0) !== 0 || m.id === memberId)
      .map((m) => ({ id: m.id, name: m.name })),
  };
}
