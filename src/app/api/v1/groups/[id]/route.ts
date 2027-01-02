import { headers } from "next/headers";
import { apiMembership, json } from "@/lib/api";
import { chatUnread } from "@/lib/chat-data";
import { db } from "@/lib/db";
import { loadGroupPage } from "@/lib/group-data";
import { loadKindCard } from "@/lib/kind-card";
import { officePeople } from "@/lib/office-data";
import { viewerOf } from "@/lib/privacy";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** One group: everything the group screen, settle up and settings need, as far as this person may see it. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const show = Math.min(Math.max(Number(new URL(req.url).searchParams.get("show")) || 30, 30), 1000);
  return json(async () => {
    const { member: me, group } = await apiMembership(id);
    const manages = canManage(me.role);
    const viewer = viewerOf(me);
    const [data, waiting, chatUnreadCount, card, staff] = await Promise.all([
      loadGroupPage(id, show, viewer),
      db.changeRequest.count({ where: { groupId: id, status: "pending", ...(manages ? {} : { memberId: me.id }) } }),
      chatUnread(id, me.id),
      loadKindCard(group, me, viewer),
      group.kind === "office" ? officePeople(id, me) : [],
    ]);
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "happy-share-smoky.vercel.app";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return {
      group: {
        id: group.id,
        name: group.name,
        icon: group.icon,
        currency: group.currency,
        requireApproval: group.requireApproval,
        membersCanAddPeople: group.membersCanAddPeople,
        membersSeeAll: group.membersSeeAll,
        kind: group.kind,
        // People who may not invite anyone don't get the link.
        inviteUrl: manages || group.membersCanAddPeople ? `${proto}://${host}/join/${group.inviteCode}` : "",
      },
      me: { memberId: me.id, role: me.role },
      /** true: only this person's own figures are in this answer. */
      own: !!viewer,
      card,
      waiting,
      chatUnread: chatUnreadCount,
      repeatingCount: data.repeatingCount,
      totalSpent: data.totalSpent,
      expenseCount: data.expenseCount,
      members: data.members.map((m) => ({ id: m.id, name: m.name, role: m.role, joined: !!m.userId, active: m.active, balance: data.balances.get(m.id) ?? 0, job: m.job })),
      /** Offices: the people the forms can pick. */
      staff,
      transfers: data.transfers,
      expenses: data.expenses.map((e) => ({
        id: e.id,
        description: e.description,
        amount: e.amount,
        category: e.category,
        date: e.date.toISOString(),
        createdAt: e.createdAt.toISOString(),
        repeating: !!e.recurringBillId,
        payers: e.payers.map((p) => ({ memberId: p.memberId, amount: p.amount })),
        splits: e.splits.map((s) => ({ memberId: s.memberId, amount: s.amount })),
      })),
      payments: data.settlements.map((s) => ({
        id: s.id,
        from: s.fromMemberId,
        to: s.toMemberId,
        amount: s.amount,
        date: s.date.toISOString(),
        createdAt: s.createdAt.toISOString(),
        note: s.note,
      })),
      hasMore: data.hasMore,
      show,
    };
  });
}
