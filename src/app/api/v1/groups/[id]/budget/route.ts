import { ApiError, apiMembership, json } from "@/lib/api";
import { loadBudget } from "@/lib/budget-data";
import { viewerOf } from "@/lib/privacy";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** A home's budget for a month (?month=2027-01). */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(async () => {
    const { member, group } = await apiMembership((await params).id);
    if (group.kind !== "home") throw new ApiError(404, "This group has no budget.");
    return loadBudget(group, viewerOf(member), canManage(member.role), new URL(req.url).searchParams.get("month"));
  });
}
