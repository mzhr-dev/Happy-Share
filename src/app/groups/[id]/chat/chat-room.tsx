"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { deleteMessage, markChatRead, sendMessage } from "@/app/actions/chat";
import { Avatar } from "@/components/ui";
import { EventLine } from "./event-line";
import { categoryOf } from "@/lib/categories";
import {
  chatDay,
  chatLines,
  chatTime,
  encodeMessage,
  EVERYONE,
  insertTag,
  mergeById,
  MESSAGE_MAX,
  messageParts,
  messageText,
  tagInProgress,
  type ChatEvent,
  type ChatMember,
  type ChatMessage,
  type ChatPage,
  type ChatQuote,
  type Quotable,
} from "@/lib/chat";
import { haptic } from "@/lib/haptics";
import { formatMoney } from "@/lib/money";

const POLL_MS = 3000;
/** Messages from the same person within this time sit together under one name. */
const RUN_MS = 5 * 60 * 1000;

type Pick = { id: string; name: string };

export function ChatRoom({ initial, startQuote, now }: { initial: ChatPage; startQuote: Quotable | null; now: string }) {
  const groupId = initial.groupId;
  const meId = initial.meId;
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [events, setEvents] = useState<ChatEvent[]>(initial.events ?? []);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Pick[]>([]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [quote, setQuote] = useState<Quotable | null>(startQuote);
  const [picker, setPicker] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [tagQuery, setTagQuery] = useState<{ query: string; start: number } | null>(null);
  const [tagIndex, setTagIndex] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  const since = useRef(now);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const firstNew = useRef<string | null>(null);
  const cursorAfter = useRef<number | null>(null);

  const members = useMemo(() => new Map(initial.members.map((m) => [m.id, m])), [initial.members]);
  const nameOf = useCallback((id: string) => (id === meId ? "You" : members.get(id)?.name), [members, meId]);
  const realName = useCallback((id: string) => members.get(id)?.name, [members]);
  const cur = initial.currency;

  // Where the "New messages" line goes: the first message from someone else since you last read.
  if (firstNew.current === null) {
    const last = initial.lastReadAt ? new Date(initial.lastReadAt).getTime() : 0;
    firstNew.current = initial.messages.find((m) => m.memberId !== meId && new Date(m.createdAt).getTime() > last)?.id ?? "";
  }

  const merge = useCallback((data: { messages: ChatMessage[]; events?: ChatEvent[] }) => {
    setMessages((old) => mergeById(old, data.messages));
    setEvents((old) => mergeById(old, data.events ?? []));
  }, []);

  const toBottom = useCallback((smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  // Open at the message an alert points to, at the "New" line, or at the bottom.
  useLayoutEffect(() => {
    const hash = window.location.hash.slice(1);
    const target = (hash && document.getElementById(hash)) || (firstNew.current && document.getElementById(`m-${firstNew.current}`));
    if (target) {
      target.scrollIntoView({ block: hash ? "center" : "start" });
      if (hash) setFlash(hash.replace(/^m-/, ""));
    } else toBottom();
  }, [toBottom]);

  // New messages keep the view at the bottom if you were already there.
  useLayoutEffect(() => {
    if (atBottom.current) toBottom(true);
  }, [messages.length, events.length, toBottom]);

  // Check for new (and deleted) messages every few seconds while the page is in view.
  const poll = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const res = await fetch(`/api/v1/groups/${groupId}/chat?events=1&after=${encodeURIComponent(since.current)}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { messages: ChatMessage[]; events?: ChatEvent[]; now: string };
      since.current = data.now;
      merge(data);
      if (data.messages.length) {
        if (data.messages.some((m) => m.memberId !== meId)) markChatRead(groupId).catch(() => {});
      }
    } catch {
      // Offline for a moment: try again next time.
    }
  }, [groupId, meId, merge]);

  useEffect(() => {
    markChatRead(groupId).catch(() => {});
    const timer = setInterval(poll, POLL_MS);
    const onShow = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [groupId, poll]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(t);
  }, [flash]);

  const lines = useMemo(() => chatLines(messages, events), [messages, events]);

  const loadOlder = async () => {
    const el = scroller.current;
    const oldest = lines[0];
    if (!el || !oldest) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(`/api/v1/groups/${groupId}/chat?events=1&before=${encodeURIComponent(oldest.createdAt)}`, { cache: "no-store" });
      const data = (await res.json()) as { messages: ChatMessage[]; events?: ChatEvent[]; hasMore: boolean };
      const height = el.scrollHeight;
      atBottom.current = false;
      merge(data);
      setHasMore(data.hasMore);
      // Keep the same message under your eyes after older ones appear above.
      requestAnimationFrame(() => (el.scrollTop += el.scrollHeight - height));
    } finally {
      setLoadingOlder(false);
    }
  };

  // ---- Tagging ----
  const tagOptions = useMemo(() => {
    if (!tagQuery) return [];
    const q = tagQuery.query.toLowerCase();
    const people = initial.members
      .filter((m) => m.active && m.id !== meId && m.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
    const everyone = "everyone".startsWith(q) || q === "" ? [{ id: EVERYONE, name: "everyone", joined: true, active: true } as ChatMember] : [];
    return [...everyone, ...people].slice(0, 8);
  }, [tagQuery, initial.members, meId]);

  const updateTagQuery = (value: string, cursor: number) => {
    setTagQuery(tagInProgress(value, cursor));
    setTagIndex(0);
  };

  const chooseTag = (m: ChatMember) => {
    const el = input.current;
    if (!el || !tagQuery) return;
    const next = insertTag(text, tagQuery.start, el.selectionStart, m.name);
    setText(next.text);
    if (m.id !== EVERYONE) setPicked((p) => (p.some((x) => x.id === m.id) ? p : [...p, { id: m.id, name: m.name }]));
    setTagQuery(null);
    cursorAfter.current = next.cursor;
  };

  // Put the cursor after an inserted tag as soon as the new text is on screen.
  useLayoutEffect(() => {
    const el = input.current;
    if (el && cursorAfter.current !== null) {
      el.focus();
      el.setSelectionRange(cursorAfter.current, cursorAfter.current);
      cursorAfter.current = null;
    }
  }, [text]);

  // ---- Sending ----
  const send = async () => {
    // Names picked from the list win; anyone else typed out in full as "@Name" is tagged too.
    const names = [...picked];
    for (const m of initial.members) if (m.active && m.id !== meId && !names.some((n) => n.name === m.name)) names.push({ id: m.id, name: m.name });
    const body = encodeMessage(text, names);
    if ((!body && !quote) || sending) return;
    setSending(true);
    setError("");
    const res = await sendMessage(groupId, { body, replyToId: replyTo?.id ?? null, quote: quote ? { kind: quote.kind, id: quote.id } : null }).catch(() => ({ error: "Couldn't send. Check your internet and try again." }));
    setSending(false);
    if ("error" in res && res.error) {
      setError(res.error);
      return;
    }
    haptic();
    setText("");
    setPicked([]);
    setReplyTo(null);
    setQuote(null);
    atBottom.current = true;
    if (window.location.search.includes("quote=")) window.history.replaceState(window.history.state, "", window.location.pathname);
    await poll();
    input.current?.focus();
  };

  const remove = async (m: ChatMessage) => {
    if (!window.confirm(m.memberId === meId ? "Delete this message for everyone?" : `Delete ${realName(m.memberId) ?? "this person"}'s message for everyone?`)) return;
    setSelected(null);
    const res = await deleteMessage(groupId, m.id);
    if (res.error) setError(res.error);
    else poll();
  };

  const jumpTo = (id: string) => {
    const el = document.getElementById(`m-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(id);
  };

  // ---- Drawing ----
  const rows: React.ReactNode[] = [];
  let lastDay = "";
  lines.forEach((line, i) => {
    const day = chatDay(line.createdAt);
    if (day !== lastDay) {
      rows.push(
        <div key={`d-${line.id}`} className="sticky top-2 z-[1] my-3 flex justify-center">
          <span className="rounded-full bg-chat-bg/85 px-3 py-1 text-xs font-medium text-slate-400 backdrop-blur">{day}</span>
        </div>,
      );
      lastDay = day;
    }
    if (line.type === "event") {
      rows.push(<EventLine key={line.id} e={line.e} groupId={groupId} onChange={poll} />);
      return;
    }
    const m = line.m;
    if (m.id === firstNew.current) {
      rows.push(
        <div key="new" className="my-3 flex items-center gap-3 text-xs font-semibold text-credit-700">
          <span className="h-px flex-1 bg-credit-300" />
          New messages
          <span className="h-px flex-1 bg-credit-300" />
        </div>,
      );
    }
    // A change in between starts a new run of messages.
    const msgAt = (k: number) => (lines[k]?.type === "msg" ? lines[k].m : undefined);
    const prev = msgAt(i - 1);
    const next = msgAt(i + 1);
    const sameAsPrev = !!prev && prev.memberId === m.memberId && chatDay(prev.createdAt) === day && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < RUN_MS && m.id !== firstNew.current;
    const sameAsNext = !!next && next.memberId === m.memberId && chatDay(next.createdAt) === day && new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() < RUN_MS && next.id !== firstNew.current;
    rows.push(
      <Bubble
        key={m.id}
        m={m}
        mine={m.memberId === meId}
        first={!sameAsPrev}
        last={!sameAsNext}
        author={realName(m.memberId) ?? "Someone"}
        nameOf={nameOf}
        realName={realName}
        meId={meId}
        groupId={groupId}
        currency={cur}
        selected={selected === m.id}
        flash={flash === m.id}
        canDelete={!m.deleted && (m.memberId === meId || initial.canModerate)}
        onSelect={() => setSelected(selected === m.id ? null : m.id)}
        onReply={() => {
          setReplyTo(m);
          setSelected(null);
          input.current?.focus();
        }}
        onDelete={() => remove(m)}
        onJump={jumpTo}
      />,
    );
  });

  const canSend = (!!text.trim() || !!quote) && !sending && text.length <= MESSAGE_MAX;

  return (
    <>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto max-w-2xl px-3 pb-4 pt-2 sm:px-6">
          {hasMore ? (
            <div className="flex justify-center py-3">
              <button type="button" onClick={loadOlder} disabled={loadingOlder} className="btn-secondary px-4 py-1.5 text-sm">
                {loadingOlder ? "Loading…" : "Show earlier"}
              </button>
            </div>
          ) : lines.length ? (
            <p className="py-4 text-center text-xs text-slate-400">This is the start of the group&apos;s chat.</p>
          ) : null}
          {rows}
          {messages.length === 0 && <EmptyChat />}
        </div>
      </div>

      {/* The message box. */}
      <div className="border-t border-rule bg-chat-bg pb-[env(safe-area-inset-bottom)]">
        <div className="relative mx-auto max-w-2xl px-3 py-2.5 sm:px-6">
          {tagQuery && tagOptions.length > 0 && (
            <div role="listbox" aria-label="Tag someone" className="pop-in absolute bottom-full left-3 right-3 mb-2 max-h-72 overflow-y-auto rounded-2xl border border-rule bg-sheet p-1.5 shadow-[0_12px_32px_rgb(15_36_18/0.16)] sm:left-6 sm:right-auto sm:w-80">
              {tagOptions.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  role="option"
                  aria-selected={i === tagIndex}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => chooseTag(m)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${i === tagIndex ? "bg-slate-100" : "hover:bg-slate-100"}`}
                >
                  {m.id === EVERYONE ? (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">@</span>
                  ) : (
                    <Avatar name={m.name} id={m.id} size="sm" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{m.id === EVERYONE ? "everyone" : m.name}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {m.id === EVERYONE ? `Tag all ${initial.members.filter((x) => x.active).length} people` : m.joined ? "Gets an alert" : "Hasn't joined Paynest, so no alert"}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {(replyTo || quote) && (
            <div className="mb-2 space-y-2">
              {replyTo && (
                <Attachment onClear={() => setReplyTo(null)} label="Cancel reply">
                  <p className="text-xs font-semibold text-credit-700">Replying to {nameOf(replyTo.memberId)}</p>
                  <p className="truncate text-[13px] text-slate-600">{replyTo.deleted ? "Message deleted" : messageText(replyTo.body, realName) || quoteLabel(replyTo.quote)}</p>
                </Attachment>
              )}
              {quote && (
                <Attachment onClear={() => setQuote(null)} label="Remove the quoted item">
                  <QuoteLine q={quote} currency={cur} />
                </Attachment>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-label="Quote an expense or payment"
              onClick={() => setPicker(true)}
              className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-bubble hover:text-ink active:scale-90"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <textarea
              ref={input}
              value={text}
              rows={1}
              maxLength={MESSAGE_MAX + 200}
              placeholder="Message · type @ to tag someone"
              aria-label="Message"
              onChange={(e) => {
                setText(e.target.value);
                setError("");
                updateTagQuery(e.target.value, e.target.selectionStart);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
              }}
              onSelect={(e) => updateTagQuery(e.currentTarget.value, e.currentTarget.selectionStart)}
              onBlur={() => setTimeout(() => setTagQuery(null), 150)}
              onKeyDown={(e) => {
                if (tagQuery && tagOptions.length) {
                  if (e.key === "ArrowDown") return (e.preventDefault(), setTagIndex((tagIndex + 1) % tagOptions.length));
                  if (e.key === "ArrowUp") return (e.preventDefault(), setTagIndex((tagIndex - 1 + tagOptions.length) % tagOptions.length));
                  if (e.key === "Enter" || e.key === "Tab") return (e.preventDefault(), chooseTag(tagOptions[tagIndex]!));
                  if (e.key === "Escape") return setTagQuery(null);
                }
                // Enter sends on a computer; on a phone keyboard it makes a new line.
                if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
                  e.preventDefault();
                  send();
                }
              }}
              className="max-h-36 min-h-11 flex-1 resize-none rounded-3xl border border-transparent bg-bubble px-4 py-2.5 text-[16px] leading-snug text-ink outline-none transition placeholder:text-slate-400 focus:border-slate-300"
              style={{ outline: "none" }}
            />
            <button
              type="button"
              aria-label="Send"
              onClick={send}
              disabled={!canSend}
              className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mine text-mine-ink transition hover:brightness-110 active:scale-90 disabled:bg-bubble disabled:text-slate-400 disabled:active:scale-100"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            </button>
          </div>
          {text.length > MESSAGE_MAX - 200 && <p className={`mt-1 text-right text-xs ${text.length > MESSAGE_MAX ? "text-debit-700" : "text-slate-500"}`}>{text.length} / {MESSAGE_MAX}</p>}
          {error && <p className="mt-2 rounded-xl bg-debit-50 px-3 py-2 text-sm text-debit-700">{error}</p>}
        </div>
      </div>

      {picker && (
        <QuotePicker
          groupId={groupId}
          currency={cur}
          onClose={() => setPicker(false)}
          onPick={(q) => {
            setQuote(q);
            setPicker(false);
            input.current?.focus();
          }}
        />
      )}
    </>
  );
}

function EmptyChat() {
  return (
    <div className="mx-auto mt-16 mb-6 max-w-xs text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-credit-50 text-2xl">💬</div>
      <p className="mt-4 text-[17px] font-semibold">Start the conversation</p>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">
        Ask about a bill, tag someone with <b className="text-ink">@</b>, or tap <b className="text-ink">+</b> to quote an expense.
      </p>
    </div>
  );
}

function Attachment({ children, onClear, label }: { children: React.ReactNode; onClear: () => void; label: string }) {
  return (
    <div className="pop-in flex items-center gap-3 rounded-2xl border-l-2 border-credit-600 bg-bubble py-2 pl-3 pr-2">
      <div className="min-w-0 flex-1">{children}</div>
      <button type="button" aria-label={label} onClick={onClear} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-ink">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

function quoteLabel(q: ChatQuote | null) {
  if (!q) return "";
  if (q.deleted && q.hidden) return q.kind === "expense" ? "An expense you're not part of" : "A payment you're not part of";
  if (q.deleted) return q.kind === "expense" ? "An expense (deleted)" : "A payment (deleted)";
  return q.kind === "expense" ? `🧾 ${q.description}` : `↔ ${q.from} paid ${q.to}`;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });

/** One line about a quoted item, for the message box and the picker. */
function QuoteLine({ q, currency }: { q: Quotable; currency: string }) {
  return q.kind === "expense" ? (
    <div className="flex items-center gap-3">
      <span className="text-xl" aria-hidden="true">{categoryOf(q.category).icon}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{q.description}</p>
        <p className="truncate text-xs text-slate-500">{q.paidBy} · {shortDate(q.date)}</p>
      </div>
      <span className="num shrink-0 text-[14px] font-semibold">{formatMoney(q.amount, currency)}</span>
    </div>
  ) : (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-50 text-sky-700" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h13l-3-3M21 17H8l3 3" /></svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{q.from} paid {q.to}</p>
        <p className="truncate text-xs text-slate-500">Payment · {shortDate(q.date)}{q.note ? ` · ${q.note}` : ""}</p>
      </div>
      <span className="num shrink-0 text-[14px] font-semibold">{formatMoney(q.amount, currency)}</span>
    </div>
  );
}

/** A quoted expense or payment inside a message: a small card that opens it. */
function QuoteCard({ q, groupId, currency, mine }: { q: ChatQuote; groupId: string; currency: string; mine: boolean }) {
  if (q.deleted)
    return (
      <div className={`mb-1.5 rounded-2xl px-3 py-2 text-[13px] italic ${mine ? "bg-white/10 text-mine-ink/75" : "bg-bubble-card text-slate-500"}`}>
        {q.hidden ? `Only the people in this ${q.kind} can see it` : `This ${q.kind} was deleted`}
      </div>
    );
  const title = mine ? "text-mine-ink" : "text-ink";
  const sub = mine ? "text-mine-ink/70" : "text-slate-500";
  const badge = `flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mine ? "bg-white/15" : "bg-bubble"}`;
  const inner = (
    <div className="flex items-center gap-3">
      {q.kind === "expense" ? (
        <span className={`${badge} text-lg`} aria-hidden="true">
          {categoryOf(q.category).icon}
        </span>
      ) : (
        <span className={`${badge} ${mine ? "text-mine-ink" : "text-sky-700"}`} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h13l-3-3M21 17H8l3 3" /></svg>
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[15px] font-semibold ${title}`}>{q.kind === "expense" ? q.description : `${q.from} paid ${q.to}`}</p>
        <p className={`truncate text-xs ${sub}`}>
          {q.kind === "expense" ? q.paidBy : "Payment"} · {shortDate(q.date)}
          {q.kind === "payment" && q.note ? ` · ${q.note}` : ""}
        </p>
      </div>
      <span className={`num shrink-0 text-[15px] font-semibold ${title}`}>{formatMoney(q.amount, currency)}</span>
    </div>
  );
  const cls = `mb-1.5 block w-72 max-w-full rounded-2xl p-2.5 transition active:scale-[0.99] ${mine ? "bg-white/12 hover:bg-white/18" : "bg-bubble-card hover:opacity-90"}`;
  return (
    <Link href={q.kind === "expense" ? `/groups/${groupId}/expenses/${q.id}` : `/groups/${groupId}?tab=balances`} className={cls} onClick={(e) => e.stopPropagation()}>
      {inner}
    </Link>
  );
}

function Bubble({
  m,
  mine,
  first,
  last,
  author,
  nameOf,
  realName,
  meId,
  groupId,
  currency,
  selected,
  flash,
  canDelete,
  onSelect,
  onReply,
  onDelete,
  onJump,
}: {
  m: ChatMessage;
  mine: boolean;
  first: boolean;
  last: boolean;
  author: string;
  nameOf: (id: string) => string | undefined;
  realName: (id: string) => string | undefined;
  meId: string;
  groupId: string;
  currency: string;
  selected: boolean;
  flash: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onReply: () => void;
  onDelete: () => void;
  onJump: (id: string) => void;
}) {
  const tone = m.deleted ? "border border-rule bg-transparent text-slate-400" : mine ? "bg-mine text-mine-ink" : "bg-bubble text-ink";
  const corner = mine ? (first ? "rounded-tr-md" : "") + (last ? "" : " rounded-br-md") : (first ? "rounded-tl-md" : "") + (last ? "" : " rounded-bl-md");
  return (
    <div id={`m-${m.id}`} className={`group/msg flex items-end gap-2 ${mine ? "justify-end" : ""} ${first ? "mt-3" : "mt-0.5"}`}>
      {!mine && <div className="w-7 shrink-0">{last && <Avatar name={author} id={m.memberId} size="sm" />}</div>}
      <div className={`flex max-w-[80%] flex-col sm:max-w-[70%] ${mine ? "items-end" : "items-start"}`}>
        {!mine && first && <span className="mb-1 ml-3 text-xs font-semibold text-slate-500">{author}</span>}
        <div className={`flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
          <div
            role="button"
            tabIndex={0}
            onClick={m.deleted ? undefined : onSelect}
            onKeyDown={(e) => e.key === "Enter" && !m.deleted && onSelect()}
            className={`min-w-0 cursor-pointer select-text rounded-[20px] px-3.5 py-2 text-[15px] leading-snug transition ${tone} ${corner} ${flash ? "ring-4 ring-amber-300/70" : ""} ${selected ? "ring-2 ring-credit-600/50" : ""}`}
          >
            {m.deleted ? (
              <span className="italic">Message deleted</span>
            ) : (
              <>
                {m.replyTo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onJump(m.replyTo!.id);
                    }}
                    className={`mb-1.5 block w-full rounded-xl border-l-2 px-2.5 py-1 text-left ${mine ? "border-white/60 bg-white/12" : "border-credit-600 bg-bubble-card"}`}
                  >
                    <span className={`block text-xs font-semibold ${mine ? "text-mine-ink" : "text-credit-700"}`}>{nameOf(m.replyTo.memberId) ?? "Someone"}</span>
                    <span className={`block truncate text-[13px] ${mine ? "text-mine-ink/80" : "text-slate-500"}`}>{m.replyTo.deleted ? "Message deleted" : messageText(m.replyTo.body, realName) || "Shared an item"}</span>
                  </button>
                )}
                {m.quote && <QuoteCard q={m.quote} groupId={groupId} currency={currency} mine={mine} />}
                {m.body && (
                  <p className="whitespace-pre-wrap break-words">
                    {messageParts(m.body).map((p, i) =>
                      p.type === "text" ? (
                        <span key={i}>{p.text}</span>
                      ) : (
                        <span
                          key={i}
                          className={`font-semibold ${
                            mine ? "rounded-md bg-white/15 px-1" : p.id === meId || p.id === EVERYONE ? "rounded-md bg-tag-me px-1 text-tag-me-ink" : "text-credit-700"
                          }`}
                        >
                          @{p.id === EVERYONE ? "everyone" : (realName(p.id) ?? "someone")}
                        </span>
                      ),
                    )}
                  </p>
                )}
              </>
            )}
            {last && <span className={`mt-0.5 block text-right text-[11px] ${mine && !m.deleted ? "text-mine-ink/70" : "text-slate-400"}`}>{chatTime(m.createdAt)}</span>}
          </div>
          {/* Computers: a reply button shows on hover. */}
          {!m.deleted && (
            <button
              type="button"
              aria-label="Reply"
              onClick={onReply}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 opacity-0 transition hover:bg-bubble hover:text-ink group-hover/msg:opacity-100 sm:flex"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 6 6v4" /></svg>
            </button>
          )}
        </div>
        {selected && (
          <div className={`pop-in mt-1.5 flex gap-1.5 ${mine ? "justify-end" : ""}`}>
            <button type="button" onClick={onReply} className="btn-secondary px-3 py-1 text-[13px]">
              Reply
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(messageText(m.body, realName)).catch(() => {});
                onSelect();
              }}
              className="btn-secondary px-3 py-1 text-[13px]"
            >
              Copy
            </button>
            {canDelete && (
              <button type="button" onClick={onDelete} className="btn-danger px-3 py-1 text-[13px]">
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** A sheet listing recent expenses and payments to quote. */
function QuotePicker({ groupId, currency, onClose, onPick }: { groupId: string; currency: string; onClose: () => void; onPick: (q: Quotable) => void }) {
  const [items, setItems] = useState<Quotable[] | null>(null);
  const [search, setSearch] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`/api/v1/groups/${groupId}/chat/quotable`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items: Quotable[] }) => setItems(d.items))
      .catch(() => setFailed(true));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [groupId, onClose]);
  const q = search.trim().toLowerCase();
  const shown = (items ?? []).filter((i) => !q || (i.kind === "expense" ? i.description : `${i.from} ${i.to} ${i.note ?? ""}`).toLowerCase().includes(q));
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Quote an expense or payment">
      <button type="button" aria-label="Close" onClick={onClose} className="fade-in absolute inset-0 bg-ink/40" />
      <div className="sheet-up relative flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-3xl bg-sheet pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="section-title">Quote in chat</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:text-ink">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="px-5 pb-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses and payments" className="field py-2.5" autoFocus />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {failed ? (
            <p className="px-3 py-6 text-center text-sm text-debit-700">Couldn&apos;t load. Check your internet and try again.</p>
          ) : items === null ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">Loading…</p>
          ) : shown.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">{items.length ? "Nothing matches." : "No expenses or payments yet."}</p>
          ) : (
            shown.map((i) => (
              <button key={`${i.kind}-${i.id}`} type="button" onClick={() => onPick(i)} className="block w-full rounded-2xl px-3 py-2.5 text-left transition hover:bg-slate-100 active:scale-[0.99]">
                <QuoteLine q={i} currency={currency} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
