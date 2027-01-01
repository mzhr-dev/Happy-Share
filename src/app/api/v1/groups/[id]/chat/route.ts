import { apiMembership, json } from "@/lib/api";
import { loadChat, loadChatPage } from "@/lib/chat-data";

export const dynamic = "force-dynamic";

/**
 * The group's chat. No query: the whole screen (people, latest messages and
 * where you'd read up to). ?after=<time>: only what's new or deleted since
 * (the open chat asks every few seconds). ?before=<time>: older messages.
 * ?events=1: with the group's changes between the messages (newer apps).
 */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(async () => {
    const { id } = await params;
    const { member, group } = await apiMembership(id);
    const q = new URL(req.url).searchParams;
    const after = q.get("after") ?? undefined;
    const before = q.get("before") ?? undefined;
    // "now" is the server's clock: the next ?after= starts from it, so no message slips between checks.
    const events = q.get("events") === "1";
    const now = new Date().toISOString();
    if (after || before) return { ...(await loadChat(group, member, { after, before, events })), now };
    return { ...(await loadChatPage(group, member, events)), now };
  });
}
