import { ApiError, apiMembership, json } from "@/lib/api";
import { loadLedger } from "@/lib/office-data";

export const dynamic = "force-dynamic";

/** An office's book for a month (?month=2027-01), as far as this person may see it. */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(async () => {
    const { member, group } = await apiMembership((await params).id);
    if (group.kind !== "office") throw new ApiError(404, "This group isn't an office.");
    return loadLedger(group, member, new URL(req.url).searchParams.get("month"));
  });
}
