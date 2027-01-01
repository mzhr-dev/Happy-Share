import { apiMembership, json } from "@/lib/api";
import { db } from "@/lib/db";
import { requestDetails } from "@/lib/requests";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** Waiting and recently handled change requests (all for admins and managers, your own for members). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    const { member: me, group } = await apiMembership(id);
    const manages = canManage(me.role);
    const mine = manages ? {} : { memberId: me.id };
    const [pending, done] = await Promise.all([
      db.changeRequest.findMany({ where: { groupId: id, status: "pending", ...mine }, include: { member: true }, orderBy: { createdAt: "asc" } }),
      db.changeRequest.findMany({ where: { groupId: id, status: { not: "pending" }, ...mine }, include: { member: true }, orderBy: { decidedAt: "desc" }, take: 15 }),
    ]);
    const details = await requestDetails(id, group.currency, me.id, pending);
    return {
      manages,
      requireApproval: group.requireApproval,
      pending: pending.map((r) => ({
        id: r.id,
        kind: r.kind,
        summary: r.summary,
        memberId: r.memberId,
        memberName: r.member.name,
        isMine: r.memberId === me.id,
        createdAt: r.createdAt.toISOString(),
        details: details(r),
      })),
      done: done.map((r) => ({
        id: r.id,
        summary: r.summary,
        status: r.status,
        isMine: r.memberId === me.id,
        memberName: r.member.name,
        decidedBy: r.decidedBy,
        decidedAt: r.decidedAt?.toISOString() ?? null,
      })),
    };
  });
}
