import { ApiError, apiMembership, json } from "@/lib/api";
import { canManage } from "@/lib/roles";
import { loadSalaries } from "@/lib/salary-data";

export const dynamic = "force-dynamic";

/** Everyone's salary for a month (?month=2027-01). Admins and managers only. */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(async () => {
    const { member, group } = await apiMembership((await params).id);
    if (group.kind !== "office" || !canManage(member.role)) throw new ApiError(404, "Only an admin or manager can see everyone's salaries.");
    return loadSalaries(group, new URL(req.url).searchParams.get("month"));
  });
}
