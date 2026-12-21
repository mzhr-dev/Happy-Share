import "server-only";
import type { Prisma } from "@prisma/client";
import type { ChatMember, ChatMessage, ChatPage, ChatQuote, Quotable } from "./chat";
import { db } from "./db";

const PAGE = 50;

const include = {
  expense: { include: { payers: { include: { member: { select: { name: true } } } } } },
  settlement: { include: { from: { select: { name: true } }, to: { select: { name: true } } } },
  replyTo: { select: { id: true, memberId: true, body: true, deletedAt: true } },
} satisfies Prisma.MessageInclude;

type Row = Prisma.MessageGetPayload<{ include: typeof include }>;

function paidBy(payers: { member: { name: string } }[], fromFund: boolean) {
  if (fromFund || !payers.length) return "Paid from the group fund";
  const names = payers.map((p) => p.member.name);
  return `${names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and ")} paid`;
}

function quoteOf(m: Row): ChatQuote | null {
  if (m.quoteKind === "expense") {
    const e = m.expense;
    if (!e) return { kind: "expense", deleted: true };
    return { kind: "expense", id: e.id, description: e.description, amount: e.amount, category: e.category, date: e.date.toISOString(), paidBy: paidBy(e.payers, e.fromFund) };
  }
  if (m.quoteKind === "payment") {
    const s = m.settlement;
    if (!s) return { kind: "payment", deleted: true };
    return { kind: "payment", id: s.id, from: s.from.name, to: s.to.name, amount: s.amount, date: s.date.toISOString(), note: s.note };
  }
  return null;
}

function toMessage(m: Row, meId: string): ChatMessage {
  const deleted = !!m.deletedAt;
  return {
    id: m.id,
    memberId: m.memberId,
    body: deleted ? "" : m.body,
    createdAt: m.createdAt.toISOString(),
    deleted,
    mentionsMe: !deleted && m.memberId !== meId && (m.mentionAll || m.mentions.includes(meId)),
    replyTo: m.replyTo ? { id: m.replyTo.id, memberId: m.replyTo.memberId, body: m.replyTo.deletedAt ? "" : m.replyTo.body, deleted: !!m.replyTo.deletedAt } : null,
    quote: deleted ? null : quoteOf(m),
  };
}

/**
 * One page of a group's chat, oldest first. With `after`, only messages newer
 * than it (what the open chat checks for every few seconds); with `before`,
 * the page of older ones above it.
 */
export async function loadChat(groupId: string, meId: string, opts: { before?: string; after?: string } = {}) {
  const after = opts.after ? new Date(opts.after) : null;
  const before = opts.before ? new Date(opts.before) : null;
  if (after) {
    // Newer messages, plus anything deleted since (so it disappears for everyone).
    const rows = await db.message.findMany({
      where: { groupId, OR: [{ createdAt: { gt: after } }, { deletedAt: { gt: after } }] },
      include,
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    return { messages: rows.map((r) => toMessage(r, meId)), hasMore: false };
  }
  const rows = await db.message.findMany({
    where: { groupId, ...(before ? { createdAt: { lt: before } } : {}) },
    include,
    orderBy: { createdAt: "desc" },
    take: PAGE + 1,
  });
  const hasMore = rows.length > PAGE;
  return { messages: rows.slice(0, PAGE).reverse().map((r) => toMessage(r, meId)), hasMore };
}

/** Everything the chat screen needs when it opens. */
export async function loadChatPage(group: { id: string; name: string; icon: string; currency: string }, me: { id: string; role: string }): Promise<ChatPage> {
  const [members, read, page] = await Promise.all([
    db.member.findMany({ where: { groupId: group.id }, select: { id: true, name: true, userId: true, active: true }, orderBy: { createdAt: "asc" } }),
    db.chatRead.findUnique({ where: { memberId: me.id } }),
    loadChat(group.id, me.id),
  ]);
  const people: ChatMember[] = members.map((m) => ({ id: m.id, name: m.name, joined: !!m.userId, active: m.active }));
  return {
    groupId: group.id,
    groupName: group.icon ? `${group.icon} ${group.name}` : group.name,
    currency: group.currency,
    meId: me.id,
    canModerate: me.role === "admin" || me.role === "manager",
    members: people,
    messages: page.messages,
    hasMore: page.hasMore,
    lastReadAt: read?.lastReadAt.toISOString() ?? null,
  };
}

/** Messages from others that this person hasn't seen yet. */
export async function chatUnread(groupId: string, memberId: string) {
  const read = await db.chatRead.findUnique({ where: { memberId } });
  return db.message.count({
    where: { groupId, memberId: { not: memberId }, deletedAt: null, ...(read ? { createdAt: { gt: read.lastReadAt } } : {}) },
  });
}

/** Recent expenses and payments that can be quoted, newest first. */
export async function quotable(groupId: string): Promise<Quotable[]> {
  const [expenses, payments] = await Promise.all([
    db.expense.findMany({
      where: { groupId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: { payers: { include: { member: { select: { name: true } } } } },
    }),
    db.settlement.findMany({ where: { groupId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30, include: { from: true, to: true } }),
  ]);
  const items: (Quotable & { at: number })[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, id: e.id, description: e.description, amount: e.amount, category: e.category, date: e.date.toISOString(), paidBy: paidBy(e.payers, e.fromFund), at: e.date.getTime() })),
    ...payments.map((s) => ({ kind: "payment" as const, id: s.id, from: s.from.name, to: s.to.name, amount: s.amount, date: s.date.toISOString(), note: s.note, at: s.date.getTime() })),
  ];
  return items.sort((a, b) => b.at - a.at).map(({ at: _at, ...q }) => q as Quotable);
}
