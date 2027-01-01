"use server";

import { requireMembership } from "@/lib/access";
import { keepKnownTags, MESSAGE_MAX, messageTags, messageText } from "@/lib/chat";
import { db } from "@/lib/db";
import { expenseWhere, paymentWhere, viewerOf } from "@/lib/privacy";
import { notifyGroup } from "@/lib/notify";

export type SendInput = { body: string; replyToId?: string | null; quote?: { kind: "expense" | "payment"; id: string } | null };

/**
 * Posts a chat message. Tags (<@memberId>, <@all>) alert the people tagged:
 * under the bell and on their phones. Plain messages only raise the chat's
 * unread count.
 */
export async function sendMessage(groupId: string, input: SendInput): Promise<{ ok?: true; id?: string; error?: string }> {
  const { user, member } = await requireMembership(groupId);
  const raw = String(input?.body ?? "").trim();
  const quote = input?.quote && (input.quote.kind === "expense" || input.quote.kind === "payment") ? input.quote : null;
  if (!raw && !quote) return { error: "Write a message first." };
  if (raw.length > MESSAGE_MAX) return { error: `Messages can be up to ${MESSAGE_MAX} characters.` };

  const members = await db.member.findMany({ where: { groupId }, select: { id: true, name: true, userId: true, active: true } });
  const byId = new Map(members.map((m) => [m.id, m]));
  const nameOf = (id: string) => byId.get(id)?.name;
  const body = keepKnownTags(raw, new Set(byId.keys()), nameOf);
  const tags = messageTags(body);

  let expenseId: string | null = null;
  let settlementId: string | null = null;
  if (quote?.kind === "expense") {
    const e = await db.expense.findFirst({ where: { id: quote.id, groupId, ...expenseWhere(viewerOf(member)) }, select: { id: true } });
    if (!e) return { error: "That expense isn't there any more." };
    expenseId = e.id;
  } else if (quote?.kind === "payment") {
    const s = await db.settlement.findFirst({ where: { id: quote.id, groupId, ...paymentWhere(viewerOf(member)) }, select: { id: true } });
    if (!s) return { error: "That payment isn't there any more." };
    settlementId = s.id;
  }
  const replyToId = input?.replyToId ? ((await db.message.findFirst({ where: { id: input.replyToId, groupId }, select: { id: true } }))?.id ?? null) : null;

  const message = await db.message.create({
    data: { groupId, memberId: member.id, body, mentions: tags.ids, mentionAll: tags.all, quoteKind: quote?.kind ?? null, expenseId, settlementId, replyToId },
  });
  // Sending counts as reading everything up to now.
  await db.chatRead.upsert({ where: { memberId: member.id }, create: { memberId: member.id, lastReadAt: message.createdAt }, update: { lastReadAt: message.createdAt } });

  const tagged = tags.all ? members : members.filter((m) => tags.ids.includes(m.id));
  const userIds = tagged.filter((m) => m.active && m.userId && m.userId !== user.id).map((m) => m.userId!);
  if (userIds.length) {
    const words = messageText(body, nameOf);
    const short = words.length > 140 ? `${words.slice(0, 137)}…` : words;
    await notifyGroup(groupId, user.id, {
      kind: "mention",
      only: userIds,
      url: `/groups/${groupId}/chat#m-${message.id}`,
      body: () => `${user.name}${tags.all ? " (to everyone)" : ""}: ${short || "shared an item"}`,
    });
  }
  return { ok: true, id: message.id };
}

/** Your own messages, or anyone's if you're an admin or manager. The message leaves a "deleted" line. */
export async function deleteMessage(groupId: string, messageId: string): Promise<{ ok?: true; error?: string }> {
  const { member } = await requireMembership(groupId);
  const m = await db.message.findFirst({ where: { id: messageId, groupId } });
  if (!m || m.deletedAt) return { ok: true };
  const mayDelete = m.memberId === member.id || member.role === "admin" || member.role === "manager";
  if (!mayDelete) return { error: "You can only delete your own messages." };
  await db.message.update({ where: { id: m.id }, data: { deletedAt: new Date(), body: "", mentions: [], mentionAll: false, expenseId: null, settlementId: null, quoteKind: null } });
  return { ok: true };
}

/** Marks the chat as read up to now. */
export async function markChatRead(groupId: string): Promise<{ ok: true }> {
  const { member } = await requireMembership(groupId);
  const now = new Date();
  await db.chatRead.upsert({ where: { memberId: member.id }, create: { memberId: member.id, lastReadAt: now }, update: { lastReadAt: now } });
  return { ok: true };
}
