/**
 * Group chat text, shared by the website and the phone app.
 *
 * Tags are stored inside the message text as <@memberId>, or <@all> for
 * @everyone, so a renamed person still shows under their new name. While
 * typing, people see plain "@Maya"; encodeMessage turns the names they picked
 * from the list into tags when the message is sent.
 */

import { dateFormat } from "./dates";

export const MESSAGE_MAX = 2000;
export const EVERYONE = "all";

const TAG = /<@(all|[a-z0-9]{6,40})>/g;

export type ChatPart = { type: "text"; text: string } | { type: "tag"; id: string };

/** Splits a message into plain text and tags, for drawing. */
export function messageParts(body: string): ChatPart[] {
  const parts: ChatPart[] = [];
  let last = 0;
  for (const m of body.matchAll(TAG)) {
    if (m.index! > last) parts.push({ type: "text", text: body.slice(last, m.index) });
    parts.push({ type: "tag", id: m[1]! });
    last = m.index! + m[0].length;
  }
  if (last < body.length) parts.push({ type: "text", text: body.slice(last) });
  return parts;
}

/** The ids tagged in a message (without "all") and whether @everyone was used. */
export function messageTags(body: string): { ids: string[]; all: boolean } {
  const ids = new Set<string>();
  let all = false;
  for (const m of body.matchAll(TAG)) {
    if (m[1] === EVERYONE) all = true;
    else ids.add(m[1]!);
  }
  return { ids: [...ids], all };
}

/** The message as plain words, e.g. for an alert or a reply preview. */
export function messageText(body: string, nameOf: (id: string) => string | undefined): string {
  return body.replace(TAG, (_, id: string) => (id === EVERYONE ? "@everyone" : `@${nameOf(id) ?? "someone"}`));
}

/** Tags that point at nobody in the group become plain text. */
export function keepKnownTags(body: string, known: Set<string>, nameOf: (id: string) => string | undefined): string {
  return body.replace(TAG, (whole, id: string) => (id === EVERYONE || known.has(id) ? whole : `@${nameOf(id) ?? "someone"}`));
}

/**
 * Turns what was typed into the stored form: "@everyone" and each "@Name"
 * picked from the list become tags. Longer names go first so "@Sara Khan"
 * isn't caught by "@Sara".
 */
export function encodeMessage(text: string, picked: { id: string; name: string }[]): string {
  // Someone typing "<@" by hand can't make a tag.
  let out = text.replace(/<@/g, "<\u200b@");
  out = out.replace(/@everyone\b/gi, `<@${EVERYONE}>`);
  const byLength = [...picked].sort((a, b) => b.name.length - a.name.length);
  for (const p of byLength) {
    const escaped = p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(^|[^\\w<])@${escaped}(?![\\w])`, "g"), (_, before: string) => `${before}<@${p.id}>`);
  }
  return out.trim();
}

/**
 * While typing: the "@word" right before the cursor, if the person is in the
 * middle of a tag. Answers the text after @ and where the @ is.
 */
export function tagInProgress(text: string, cursor: number): { query: string; start: number } | null {
  const before = text.slice(0, cursor);
  const m = before.match(/(^|\s)@([^\s@]{0,30})$/);
  if (!m) return null;
  return { query: m[2]!, start: cursor - m[2]!.length - 1 };
}

/** Puts "@Name " in place of the tag being typed. Answers the new text and cursor. */
export function insertTag(text: string, start: number, cursor: number, name: string): { text: string; cursor: number } {
  const insert = `@${name} `;
  const next = text.slice(0, start) + insert + text.slice(cursor).replace(/^\s/, "");
  return { text: next, cursor: start + insert.length };
}

const weekDay = dateFormat("en", { weekday: "long", day: "numeric", month: "short" });
const weekDayYear = dateFormat("en", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
const plainDay = dateFormat("en", { day: "numeric", month: "short" });
const plainDayYear = dateFormat("en", { day: "numeric", month: "short", year: "numeric" });
const clock = dateFormat("en", { hour: "numeric", minute: "2-digit" });

/** Day headings in the chat: Today, Yesterday, or a date. */
export function chatDay(iso: string | Date, now = new Date()): string {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const sameYear = d.getFullYear() === now.getFullYear();
  return (diff < 7 ? (sameYear ? weekDay : weekDayYear) : sameYear ? plainDay : plainDayYear)(d);
}

export function chatTime(iso: string | Date): string {
  return clock(new Date(iso));
}

// The shapes the server sends for a chat (website and app).
export type ChatQuote =
  | { kind: "expense"; id: string; deleted?: false; description: string; amount: number; category: string; date: string; paidBy: string }
  | { kind: "payment"; id: string; deleted?: false; from: string; to: string; amount: number; date: string; note: string | null }
  | { kind: "expense" | "payment"; deleted: true; /** It exists, but this person isn't part of it. */ hidden?: boolean };

export type ChatMessage = {
  id: string;
  memberId: string;
  body: string;
  createdAt: string;
  deleted: boolean;
  mentionsMe: boolean;
  replyTo: { id: string; memberId: string; body: string; deleted: boolean } | null;
  quote: ChatQuote | null;
};

/** A change in the group, shown between the messages. Only ones this person may see are sent. */
export type ChatEvent = {
  id: string;
  createdAt: string;
  kind: string; // people | group | expense | payment | bill | request | salary | budget
  actor: string;
  mine: boolean;
  text: string;
  /** Where tapping it goes, if there's something to open. */
  path: string | null;
  /** A change waiting for approval (or already decided), with its buttons. */
  request: { id: string; summary: string; details: string[]; status: string; decidedBy: string | null; canDecide: boolean; isMine: boolean } | null;
};

export const EVENT_ICON: Record<string, string> = { people: "👋", group: "⚙️", expense: "🧾", payment: "🤝", bill: "🔁", request: "⏳", salary: "💼", income: "💰", budget: "⚠️" };

/** One line of the chat: a message or a change, oldest first. */
export type ChatLine = { type: "msg"; id: string; createdAt: string; m: ChatMessage } | { type: "event"; id: string; createdAt: string; e: ChatEvent };

export function chatLines(messages: ChatMessage[], events: ChatEvent[]): ChatLine[] {
  const lines: ChatLine[] = [
    ...messages.map((m) => ({ type: "msg" as const, id: m.id, createdAt: m.createdAt, m })),
    ...events.map((e) => ({ type: "event" as const, id: e.id, createdAt: e.createdAt, e })),
  ];
  return lines.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Puts newly loaded rows into the ones already shown (the same id replaces it), oldest first. */
export function mergeById<T extends { id: string; createdAt: string }>(old: T[], incoming: T[]): T[] {
  if (!incoming.length) return old;
  const byId = new Map(old.map((x) => [x.id, x]));
  for (const x of incoming) byId.set(x.id, x);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export type ChatMember = { id: string; name: string; joined: boolean; active: boolean };

export type ChatPage = {
  groupId: string;
  groupName: string;
  currency: string;
  meId: string;
  canModerate: boolean;
  members: ChatMember[];
  messages: ChatMessage[];
  events?: ChatEvent[];
  /** More, older messages exist (load with ?before=). */
  hasMore: boolean;
  /** Where this person had read up to before opening, for the "New" line. */
  lastReadAt: string | null;
};

export type Quotable =
  | { kind: "expense"; id: string; description: string; amount: number; category: string; date: string; paidBy: string }
  | { kind: "payment"; id: string; from: string; to: string; amount: number; date: string; note: string | null };
