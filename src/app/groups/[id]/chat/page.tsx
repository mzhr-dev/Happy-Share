import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { viewerOf } from "@/lib/privacy";
import { loadChatPage, quotable } from "@/lib/chat-data";
import type { Quotable } from "@/lib/chat";
import { ChatRoom } from "./chat-room";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { group } = await requireMembership((await params).id);
  return { title: `Chat · ${group.name}` };
}

/** The group's chat. ?quote=expense:<id> (from a receipt) opens it with that expense attached. */
export default async function ChatPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ quote?: string }> }) {
  const { id } = await params;
  const { quote } = await searchParams;
  const { member, group } = await requireMembership(id);
  const now = new Date().toISOString(); // before loading, so the first check misses nothing
  const page = await loadChatPage(group, member, true);
  let start: Quotable | null = null;
  const [kind, qid] = (quote ?? "").split(":");
  if ((kind === "expense" || kind === "payment") && qid) start = (await quotable(id, viewerOf(member))).find((q) => q.kind === kind && q.id === qid) ?? null;
  const people = page.members.filter((m) => m.active).length;

  return (
    <div className="flex h-dvh flex-col bg-chat-bg">
      <PageHeader title={page.groupName} back={`/groups/${id}`} subtitle={`Chat · ${people} ${people === 1 ? "person" : "people"}`} />
      <ChatRoom initial={page} startQuote={start} now={now} />
    </div>
  );
}
