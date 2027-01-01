import { ApiError, apiMembership, json } from "@/lib/api";
import { canManage } from "@/lib/roles";
import { loadSalaryPerson } from "@/lib/salary-data";

export const dynamic = "force-dynamic";

/** One person's salary for a month: your own, or anyone's for admins and managers. */
export function GET(req: Request, { params }: { params: Promise<{ id: string; memberId: string }> }) {
  return json(async () => {
    const { id, memberId } = await params;
    const { member: me, group } = await apiMembership(id);
    const manages = canManage(me.role);
    const page = group.kind === "office" && (manages || memberId === me.id) ? await loadSalaryPerson(group, memberId, me, manages, new URL(req.url).searchParams.get("month")) : null;
    if (!page) throw new ApiError(404, "You can only open your own salary.");
    return page;
  });
}
