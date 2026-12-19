import { apiMembership, json } from "@/lib/api";
import { loadGroupPage } from "@/lib/group-data";

export const dynamic = "force-dynamic";

/** One group: people and balances, who should pay whom, and recent activity. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    const { member: me, group } = await apiMembership(id);
    const data = await loadGroupPage(id, 50);
    const people = data.members
      .filter((m) => m.active)
      .map((m) => ({ id: m.id, name: m.name, role: m.role, joined: !!m.userId, isMe: m.id === me.id, balance: data.balances.get(m.id) ?? 0 }));
    return {
      group: { id: group.id, name: group.name, icon: group.icon, currency: group.currency, requireApproval: group.requireApproval },
      me: { memberId: me.id, role: me.role, balance: data.balances.get(me.id) ?? 0 },
      totalSpent: data.totalSpent,
      expenseCount: data.expenseCount,
      people,
      transfers: data.transfers.map((t) => ({ from: t.from, to: t.to, amount: t.amount })),
      names: Object.fromEntries(data.nameOf),
      expenses: data.expenses.map((e) => ({
        id: e.id,
        description: e.description,
        amount: e.amount,
        category: e.category,
        date: e.date.toISOString(),
        paidBy: e.payers.map((p) => p.memberId),
        myShare: e.splits.find((s) => s.memberId === me.id)?.amount ?? 0,
        iPaid: e.payers.find((p) => p.memberId === me.id)?.amount ?? 0,
      })),
      payments: data.settlements.map((s) => ({ id: s.id, from: s.fromMemberId, to: s.toMemberId, amount: s.amount, date: s.date.toISOString(), note: s.note })),
      hasMore: data.hasMore,
    };
  });
}
