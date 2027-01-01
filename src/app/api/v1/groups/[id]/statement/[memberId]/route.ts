import { ApiError, apiMembership, json } from "@/lib/api";
import { viewerOf } from "@/lib/privacy";
import { parsePeriod } from "@/lib/statement";
import { loadStatement } from "@/lib/statement-data";

export const dynamic = "force-dynamic";

/** One member's statement: ?period=2026-12 or ?period=all (default: this month). */
export function GET(req: Request, { params }: { params: Promise<{ id: string; memberId: string }> }) {
  return json(async () => {
    const { id, memberId } = await params;
    const { group, member } = await apiMembership(id);
    const thisMonth = new Date().toISOString().slice(0, 7);
    const period = parsePeriod(new URL(req.url).searchParams.get("period") ?? undefined, thisMonth);
    const data = await loadStatement(group, memberId, period, viewerOf(member));
    if (!data) throw new ApiError(404, "You can only open your own statement.");
    return { ...data, thisMonth };
  });
}
