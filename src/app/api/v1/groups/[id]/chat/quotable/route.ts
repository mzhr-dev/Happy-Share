import { apiMembership, json } from "@/lib/api";
import { quotable } from "@/lib/chat-data";
import { viewerOf } from "@/lib/privacy";

export const dynamic = "force-dynamic";

/** Recent expenses and payments to quote in the chat. */
export function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(async () => {
    const { id } = await params;
    const { group, member } = await apiMembership(id);
    return { currency: group.currency, items: await quotable(id, viewerOf(member)) };
  });
}
