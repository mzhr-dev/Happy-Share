import { apiUser, json } from "@/lib/api";
import { balancesFromTotals } from "@/lib/balances";
import { db } from "@/lib/db";
import { memberTotals, withDueBills } from "@/lib/group-data";

export const dynamic = "force-dynamic";

/** Your groups with your balance in each, plus totals per currency (same as the Groups page). */
export function GET() {
  return json(async () => {
    const user = await apiUser();
    const memberships = await db.member.findMany({
      where: { userId: user.id, active: true },
      include: { group: { include: { _count: { select: { members: { where: { active: true } } } } } } },
      orderBy: { createdAt: "desc" },
    });
    const totals = await withDueBills(
      memberships.map((m) => m.groupId),
      () => memberTotals({ memberIds: memberships.map((m) => m.id) }),
    );
    const groups = memberships.map((m) => ({
      id: m.group.id,
      name: m.group.name,
      icon: m.group.icon,
      currency: m.group.currency,
      people: m.group._count.members,
      role: m.role,
      kind: m.group.kind,
      balance: m.group.kind === "office" ? 0 : balancesFromTotals([m.id], totals).get(m.id) ?? 0,
    }));
    const sums: Record<string, { owed: number; owe: number }> = {};
    for (const g of groups) {
      const t = (sums[g.currency] ??= { owed: 0, owe: 0 });
      if (g.balance > 0) t.owed += g.balance;
      else t.owe += -g.balance;
    }
    return { groups, totals: Object.entries(sums).map(([currency, t]) => ({ currency, ...t })) };
  });
}
