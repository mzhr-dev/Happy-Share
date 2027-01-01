import "server-only";
import { budgetLines, crossed, TOTAL, totalLimit, type BudgetPage } from "./budget";
import { categoryOf } from "./categories";
import { db } from "./db";
import { formatMoney } from "./money";
import type { Viewer } from "./privacy";
import { monthKey, monthLabel, parseMonth, shiftMonth } from "./report";

const range = (month: string) => ({ gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`) });

/** What was spent per category in a month: by everyone, or (for a member) their own part. */
async function spentIn(groupId: string, month: string, viewer: Viewer) {
  const date = range(month);
  if (!viewer) {
    const rows = await db.expense.groupBy({ by: ["category"], where: { groupId, date }, _sum: { amount: true } });
    return new Map(rows.map((r) => [r.category, r._sum.amount ?? 0]));
  }
  const rows = await db.expenseSplit.findMany({ where: { memberId: viewer.memberId, expense: { groupId, date } }, select: { amount: true, expense: { select: { category: true } } } });
  const spent = new Map<string, number>();
  for (const r of rows) spent.set(r.expense.category, (spent.get(r.expense.category) ?? 0) + r.amount);
  return spent;
}

const limitsOf = async (groupId: string) => new Map((await db.budget.findMany({ where: { groupId } })).map((b) => [b.category, b.amount]));
const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

export async function loadBudget(group: { id: string; name: string; currency: string }, viewer: Viewer, canEdit: boolean, asked?: string | null): Promise<BudgetPage> {
  const thisMonth = monthKey(new Date());
  const m = parseMonth(asked ?? undefined);
  const month = m && m <= thisMonth ? m : thisMonth;
  const [spent, limits] = await Promise.all([spentIn(group.id, month, viewer), viewer ? new Map<string, number>() : limitsOf(group.id)]);
  return {
    month,
    thisMonth,
    currency: group.currency,
    groupName: group.name,
    canEdit,
    ownOnly: !!viewer,
    total: { spent: sum(spent), limit: totalLimit(limits) },
    totalSet: limits.get(TOTAL) ?? null,
    lines: budgetLines(spent, limits),
  };
}

/** Before an expense is saved in a home group: remembers the month, so afterwards we can tell which limits it pushed past. */
export async function watchBudget(group: { id: string; kind: string; currency: string }, date: Date) {
  if (group.kind !== "home") return async () => {};
  const month = monthKey(date);
  const [limits, before] = await Promise.all([limitsOf(group.id), spentIn(group.id, month, null)]);
  return async () => {
    if (!limits.size) return;
    const after = await spentIn(group.id, month, null);
    for (const key of crossed(before, after, limits)) {
      const used = key === TOTAL ? sum(after) : after.get(key) ?? 0;
      const limit = limits.get(key)!;
      const what = key === TOTAL ? "the home" : categoryOf(key).label;
      await db.activity.create({
        data: {
          groupId: group.id,
          actorName: "Paynest",
          kind: "budget",
          message: `noticed that ${what} is ${formatMoney(used - limit, group.currency)} over budget for ${monthLabel(month)}`,
        },
      });
    }
  };
}
