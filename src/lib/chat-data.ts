import "server-only";
import type { Prisma } from "@prisma/client";
import type { ChatEvent, ChatMember, ChatMessage, ChatPage, ChatQuote, Quotable } from "./chat";
import { db } from "./db";
import { activityWhere, expenseWhere, paymentWhere, viewerOf, type Viewer } from "./privacy";
import { requestDetails } from "./requests";
import { canManage } from "./roles";

const PAGE = 50;

const include = {
  expense: { include: { payers: { include: { member: { select: { name: true } } } }, splits: { select: { memberId: true } } } },
  settlement: { include: { from: { select: { name: true } }, to: { select: { name: true } } } },
  replyTo: { select: { id: true, memberId: true, body: true, deletedAt: true } },
} satisfies Prisma.MessageInclude;

type Row = Prisma.MessageGetPayload<{ include: typeof include }>;

function paidBy(payers: { member: { name: string } }[], fromFund: boolean) {
  if (fromFund || !payers.length) return "Paid from the group fund";
  const names = payers.map((p) => p.member.name);
  return `${names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and ")} paid`;
}

function quoteOf(m: Row, v: Viewer): ChatQuote | null {
  if (m.quoteKind === "expense") {
    const e = m.expense;
    if (!e) return { kind: "expense", deleted: true };
    // Quoting an expense doesn't open it up to people who aren't part of it.
    if (v && e.createdById !== v.userId && ![...e.payers, ...e.splits].some((x) => x.memberId === v.memberId)) return { kind: "expense", deleted: true, hidden: true };
    return { kind: "expense", id: e.id, description: e.description, amount: e.amount, category: e.category, date: e.date.toISOString(), paidBy: paidBy(e.payers, e.fromFund) };
  }
  if (m.quoteKind === "payment") {
    const s = m.settlement;
    if (!s) return { kind: "payment", deleted: true };
    if (v && s.createdById !== v.userId && s.fromMemberId !== v.memberId && s.toMemberId !== v.memberId) return { kind: "payment", deleted: true, hidden: true };
    return { kind: "payment", id: s.id, from: s.from.name, to: s.to.name, amount: s.amount, date: s.date.toISOString(), note: s.note };
  }
  return null;
}

function toMessage(m: Row, meId: string, v: Viewer): ChatMessage {
  const deleted = !!m.deletedAt;
  return {
    id: m.id,
    memberId: m.memberId,
    body: deleted ? "" : m.body,
    createdAt: m.createdAt.toISOString(),
    deleted,
    mentionsMe: !deleted && m.memberId !== meId && (m.mentionAll || m.mentions.includes(meId)),
    replyTo: m.replyTo ? { id: m.replyTo.id, memberId: m.replyTo.memberId, body: m.replyTo.deletedAt ? "" : m.replyTo.body, deleted: !!m.replyTo.deletedAt } : null,
    quote: deleted ? null : quoteOf(m, v),
  };
}

type ChatMe = { id: string; role: string; userId: string | null; group: { membersSeeAll: boolean } };
type ChatGroup = { id: string; currency: string };
type ActivityRow = Prisma.ActivityGetPayload<object>;

async function toEvents(group: ChatGroup, me: ChatMe, rows: ActivityRow[]): Promise<ChatEvent[]> {
  const ids = <K extends "requestId" | "expenseId">(key: K) => [...new Set(rows.map((r) => r[key]).filter((x): x is string => !!x))];
  const [requests, expenses] = await Promise.all([
    ids("requestId").length ? db.changeRequest.findMany({ where: { id: { in: ids("requestId") }, groupId: group.id } }) : [],
    ids("expenseId").length ? db.expense.findMany({ where: { id: { in: ids("expenseId") }, groupId: group.id, ...expenseWhere(viewerOf(me)) }, select: { id: true } }) : [],
  ]);
  const details = await requestDetails(group.id, group.currency, me.id, requests.filter((r) => r.status === "pending"));
  const open = new Set(expenses.map((e) => e.id));
  const manages = canManage(me.role);
  return rows.map((a) => {
    const r = requests.find((x) => x.id === a.requestId);
    const staff = a.kind === "salary" ? a.memberIds[0] : undefined;
    return {
      id: a.id,
      createdAt: a.createdAt.toISOString(),
      kind: a.kind ?? "group",
      actor: a.actorName,
      mine: !!a.userId && a.userId === me.userId,
      text: a.message,
      path:
        a.expenseId && open.has(a.expenseId)
          ? `/groups/${group.id}/expenses/${a.expenseId}`
          : staff && !r
            ? `/groups/${group.id}/salary/${staff}`
            : a.kind === "budget"
              ? `/groups/${group.id}/budget`
              : null,
      request: r
        ? { id: r.id, summary: r.summary, details: r.status === "pending" ? details(r) : [], status: r.status, decidedBy: r.decidedBy, canDecide: manages, isMine: r.memberId === me.id }
        : null,
    };
  });
}

/**
 * One page of a group's chat, oldest first. With `after`, only messages newer
 * than it (what the open chat checks for every few seconds); with `before`,
 * the page of older ones above it. With `events`, the group's changes too.
 */
export async function loadChat(group: ChatGroup, me: ChatMe, opts: { before?: string; after?: string; events?: boolean } = {}) {
  const v = viewerOf(me);
  const groupId = group.id;
  const after = opts.after ? new Date(opts.after) : null;
  const before = opts.before ? new Date(opts.before) : null;
  // Only changes made since the chat shows them (older ones have no kind) and that this person may see.
  const visible: Prisma.ActivityWhereInput = { groupId, kind: { not: null }, AND: [activityWhere(me)] };
  if (after) {
    // Newer messages, plus anything deleted since (so it disappears for everyone). Newer changes, plus requests decided since.
    const [rows, decided] = await Promise.all([
      db.message.findMany({
        where: { groupId, OR: [{ createdAt: { gt: after } }, { deletedAt: { gt: after } }] },
        include,
        orderBy: { createdAt: "asc" },
        take: 200,
      }),
      opts.events ? db.changeRequest.findMany({ where: { groupId, decidedAt: { gt: after } }, select: { id: true } }) : [],
    ]);
    const acts = opts.events
      ? await db.activity.findMany({
          where: { ...visible, OR: [{ createdAt: { gt: after } }, ...(decided.length ? [{ requestId: { in: decided.map((d) => d.id) } }] : [])] },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : [];
    return { messages: rows.map((r) => toMessage(r, me.id, v)), events: await toEvents(group, me, acts), hasMore: false };
  }
  const older = before ? { createdAt: { lt: before } } : {};
  const [rows, acts] = await Promise.all([
    db.message.findMany({ where: { groupId, ...older }, include, orderBy: { createdAt: "desc" }, take: PAGE + 1 }),
    opts.events ? db.activity.findMany({ where: { ...visible, ...older }, orderBy: { createdAt: "desc" }, take: PAGE + 1 }) : [],
  ]);
  // The newest PAGE lines of both together, so nothing is skipped between pages.
  const times = [...rows, ...acts].map((x) => x.createdAt.getTime()).sort((a, b) => b - a);
  const hasMore = times.length > PAGE;
  const from = hasMore ? times[PAGE - 1]! : -Infinity;
  const keep = <T extends { createdAt: Date }>(list: T[]) => list.filter((x) => x.createdAt.getTime() >= from).reverse();
  return { messages: keep(rows).map((r) => toMessage(r, me.id, v)), events: await toEvents(group, me, keep(acts)), hasMore };
}

/** Everything the chat screen needs when it opens. */
export async function loadChatPage(group: { id: string; name: string; icon: string; currency: string }, me: ChatMe, events = false): Promise<ChatPage> {
  const [members, read, page] = await Promise.all([
    db.member.findMany({ where: { groupId: group.id }, select: { id: true, name: true, userId: true, active: true }, orderBy: { createdAt: "asc" } }),
    db.chatRead.findUnique({ where: { memberId: me.id } }),
    loadChat(group, me, { events }),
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
    events: page.events,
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

/** Recent expenses and payments this person can quote, newest first. */
export async function quotable(groupId: string, v: Viewer): Promise<Quotable[]> {
  const [expenses, payments] = await Promise.all([
    db.expense.findMany({
      where: { groupId, ...expenseWhere(v) },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: { payers: { include: { member: { select: { name: true } } } } },
    }),
    db.settlement.findMany({ where: { groupId, ...paymentWhere(v) }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30, include: { from: true, to: true } }),
  ]);
  const items: (Quotable & { at: number })[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, id: e.id, description: e.description, amount: e.amount, category: e.category, date: e.date.toISOString(), paidBy: paidBy(e.payers, e.fromFund), at: e.date.getTime() })),
    ...payments.map((s) => ({ kind: "payment" as const, id: s.id, from: s.from.name, to: s.to.name, amount: s.amount, date: s.date.toISOString(), note: s.note, at: s.date.getTime() })),
  ];
  return items.sort((a, b) => b.at - a.at).map(({ at: _at, ...q }) => q as Quotable);
}
