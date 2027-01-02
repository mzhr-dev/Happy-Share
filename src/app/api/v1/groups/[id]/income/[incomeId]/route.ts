import { ApiError, apiMembership, json } from "@/lib/api";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** One income, for the form that changes it. Admins and managers only. */
export function GET(_req: Request, { params }: { params: Promise<{ id: string; incomeId: string }> }) {
  return json(async () => {
    const { id, incomeId } = await params;
    const { member } = await apiMembership(id);
    const i = canManage(member.role) ? await db.income.findFirst({ where: { id: incomeId, groupId: id }, include: { member: { select: { name: true } } } }) : null;
    if (!i) throw new ApiError(404, "This income was deleted.");
    return { id: i.id, description: i.description, amount: toMajorString(i.amount), date: i.date.toISOString().slice(0, 10), memberId: i.memberId ?? "", memberName: i.member?.name ?? "", percent: i.percent === null ? "" : String(i.percent) };
  });
}
