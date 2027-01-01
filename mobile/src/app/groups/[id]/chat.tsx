import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, FlatList, Platform, Pressable, TextInput, View, type TextInputInstance } from "react-native";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dateFormat } from "@shared/dates";
import { categoryOf } from "@shared/categories";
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
} from "@shared/chat";
import { formatMoney } from "@shared/money";
import { Field } from "@/components/form";
import { EventLine } from "@/components/chat-event";
import { Sheet, useConfirm } from "@/components/sheet";
import { fontFor } from "@/components/text";
import { ChatSkeleton, QuoteBones } from "@/components/skeletons";
import { Avatar, FormError, HAIR, Icon, LoadError, Page, PageHeader, T } from "@/components/ui";
import { request, useAct } from "@/lib/api";
import { cacheOwner, currentGeneration, dropCache, readCache, writeCache } from "@/lib/cache";
import { success, tap } from "@/lib/haptics";
import { useSession } from "@/lib/session";
import { useKeyboardHeight } from "@/lib/keyboard";
import { useTheme } from "@/lib/theme";

const POLL_MS = 3000;
const RUN_MS = 5 * 60 * 1000;
const web = Platform.OS === "web";

type Pick = { id: string; name: string };
/** One line in the list: a message, a change in the group, a day label, or the "New messages" line. */
type Item = { key: string; kind: "msg"; m: ChatMessage; first: boolean; last: boolean } | { key: string; kind: "event"; e: ChatEvent } | { key: string; kind: "day"; label: string } | { key: string; kind: "new" };

export default function ChatScreen() {
  const { id, quote: quoteParam, m: jumpParam } = useLocalSearchParams<{ id: string; quote?: string; m?: string }>();
  const { getToken } = useSession();
  const act = useAct();
  const confirm = useConfirm();
  const t = useTheme();
  const insets = useSafeAreaInsets();

  const path = `/api/v1/groups/${id}/chat`;
  const [page, setPage] = useState<ChatPage | null>(() => readCache<ChatPage>(path));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => page?.messages ?? []);
  const [events, setEvents] = useState<ChatEvent[]>(() => page?.events ?? []);
  const [hasMore, setHasMore] = useState(page?.hasMore ?? false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sel, setSel] = useState(0);
  const [picked, setPicked] = useState<Pick[]>([]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [quote, setQuote] = useState<Quotable | null>(null);
  const [picker, setPicker] = useState(false);
  const [actionsFor, setActionsFor] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  const since = useRef<string>("");
  const firstNew = useRef<string | null>(null);
  const list = useRef<FlatList<Item>>(null);
  const input = useRef<TextInputInstance>(null);
  const focused = useRef(true);

  // ---- Loading ----
  const loading = useRef(false);
  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const { res, body } = await request(`${path}?events=1`, await getToken());
      if (res.status === 404 || res.status === 403) {
        dropCache(path);
        setPage(null);
      }
      if (!res.ok) throw new Error(body.error ?? "Couldn't load the chat.");
      const p = body as ChatPage & { now: string };
      since.current = p.now;
      if (firstNew.current === null) {
        const last = p.lastReadAt ? new Date(p.lastReadAt).getTime() : 0;
        firstNew.current = p.messages.find((x) => x.memberId !== p.meId && new Date(x.createdAt).getTime() > last)?.id ?? "";
      }
      setPage(p);
      setMessages(p.messages);
      setEvents(p.events ?? []);
      setHasMore(p.hasMore);
      setLoadError(null);
      act("markChatRead", { args: [id] });
    } catch (e) {
      setLoadError(e instanceof Error && !/network|fetch/i.test(e.message) ? e.message : "No connection. Check your internet and try again.");
    } finally {
      loading.current = false;
    }
  }, [id, path, getToken, act]);

  useEffect(() => {
    load();
  }, [load]);

  const merge = useCallback((data: { messages: ChatMessage[]; events?: ChatEvent[] }) => {
    setMessages((old) => mergeById(old, data.messages));
    setEvents((old) => mergeById(old, data.events ?? []));
  }, []);

  const poll = useCallback(async () => {
    if (!focused.current || AppState.currentState !== "active") return;
    // Still showing the saved chat (or nothing): load it properly first.
    if (!since.current) return load();
    try {
      const { res, body } = await request(`/api/v1/groups/${id}/chat?events=1&after=${encodeURIComponent(since.current)}`, await getToken());
      if (!res.ok) return;
      since.current = body.now;
      const fresh = body.messages as ChatMessage[];
      merge(body);
      if (fresh.length) {
        if (fresh.some((x) => x.memberId !== page?.meId)) act("markChatRead", { args: [id] });
      }
    } catch {
      // Offline for a moment: try again next time.
    }
  }, [id, getToken, merge, act, load, page?.meId]);

  const lines = useMemo(() => chatLines(messages, events), [messages, events]);

  // Keep the newest lines, so the chat opens straight away next time.
  useEffect(() => {
    if (!page || !since.current) return;
    const keep = lines.slice(-40);
    const saved = {
      ...page,
      messages: keep.flatMap((l) => (l.type === "msg" ? [l.m] : [])),
      events: keep.flatMap((l) => (l.type === "event" ? [l.e] : [])),
      hasMore: hasMore || lines.length > 40,
    };
    writeCache(path, saved, currentGeneration(), cacheOwner());
  }, [path, page, lines, hasMore]);

  // Check for new messages every few seconds while this screen is open.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      poll();
      const timer = setInterval(poll, POLL_MS);
      const sub = AppState.addEventListener("change", (s) => s === "active" && poll());
      return () => {
        focused.current = false;
        clearInterval(timer);
        sub.remove();
      };
    }, [poll]),
  );

  const loadOlder = async () => {
    const oldest = lines[0];
    if (!hasMore || loadingOlder || !oldest) return;
    setLoadingOlder(true);
    try {
      const { res, body } = await request(`/api/v1/groups/${id}/chat?events=1&before=${encodeURIComponent(oldest.createdAt)}`, await getToken());
      if (res.ok) {
        merge(body);
        setHasMore(body.hasMore);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  // Opened from a receipt's "Quote in chat": attach that expense.
  useEffect(() => {
    const [kind, qid] = (quoteParam ?? "").split(":");
    if ((kind !== "expense" && kind !== "payment") || !qid) return;
    (async () => {
      const { res, body } = await request(`/api/v1/groups/${id}/chat/quotable`, await getToken()).catch(() => ({ res: null, body: null }));
      if (res?.ok) setQuote((body.items as Quotable[]).find((q) => q.kind === kind && q.id === qid) ?? null);
    })();
  }, [quoteParam, id, getToken]);

  const members = useMemo(() => new Map((page?.members ?? []).map((x) => [x.id, x])), [page?.members]);
  const realName = useCallback((mid: string) => members.get(mid)?.name, [members]);
  const meId = page?.meId ?? "";
  const nameOf = useCallback((mid: string) => (mid === meId ? "You" : realName(mid)), [meId, realName]);

  // ---- The list, newest first (the list is drawn upside down so it starts at the bottom) ----
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    let lastDay = "";
    lines.forEach((line, i) => {
      const day = chatDay(line.createdAt);
      if (day !== lastDay) {
        out.push({ key: `d-${line.id}`, kind: "day", label: day });
        lastDay = day;
      }
      if (line.type === "event") {
        out.push({ key: line.id, kind: "event", e: line.e });
        return;
      }
      const m = line.m;
      if (m.id === firstNew.current) out.push({ key: "new", kind: "new" });
      // A change in between starts a new run of messages.
      const msgAt = (k: number) => {
        const l = lines[k];
        return l?.type === "msg" ? l.m : undefined;
      };
      const prev = msgAt(i - 1);
      const next = msgAt(i + 1);
      const near = (a: ChatMessage, b: ChatMessage) => a.memberId === b.memberId && chatDay(a.createdAt) === chatDay(b.createdAt) && Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < RUN_MS;
      out.push({ key: m.id, kind: "msg", m, first: !prev || !near(prev, m) || m.id === firstNew.current, last: !next || !near(m, next) || next.id === firstNew.current });
    });
    return out.reverse();
  }, [lines]);

  // Opened from an alert about one message: scroll to it once it's loaded.
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current || !jumpParam) return;
    const index = items.findIndex((x) => x.key === jumpParam);
    if (index < 0) return;
    jumped.current = true;
    setTimeout(() => {
      list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
      setFlash(jumpParam);
    }, 300);
  }, [items, jumpParam]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(timer);
  }, [flash]);

  const jumpTo = (mid: string) => {
    const index = items.findIndex((x) => x.key === mid);
    if (index < 0) return;
    list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    setFlash(mid);
  };

  // ---- Tagging ----
  const tagQuery = useMemo(() => tagInProgress(text, sel), [text, sel]);
  const tagOptions = useMemo<ChatMember[]>(() => {
    if (!tagQuery || !page) return [];
    const q = tagQuery.query.toLowerCase();
    const people = page.members
      .filter((x) => x.active && x.id !== meId && x.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
    const everyone = "everyone".startsWith(q) ? [{ id: EVERYONE, name: "everyone", joined: true, active: true }] : [];
    return [...everyone, ...people].slice(0, 6);
  }, [tagQuery, page, meId]);

  const chooseTag = (m: ChatMember) => {
    if (!tagQuery) return;
    tap();
    const next = insertTag(text, tagQuery.start, sel, m.name);
    setText(next.text);
    setSel(next.cursor);
    if (m.id !== EVERYONE) setPicked((p) => (p.some((x) => x.id === m.id) ? p : [...p, { id: m.id, name: m.name }]));
    input.current?.focus();
  };

  // ---- Sending ----
  const send = async () => {
    if (!page || sending) return;
    const names = [...picked];
    for (const m of page.members) if (m.active && m.id !== meId && !names.some((n) => n.name === m.name)) names.push({ id: m.id, name: m.name });
    const body = encodeMessage(text, names);
    if (!body && !quote) return;
    setSending(true);
    setError("");
    const res = await act("sendMessage", { args: [id], input: { body, replyToId: replyTo?.id ?? null, quote: quote ? { kind: quote.kind, id: quote.id } : null } });
    setSending(false);
    if (!res.ok) {
      setError(res.error ?? "Couldn't send. Try again.");
      return;
    }
    success();
    setText("");
    setSel(0);
    setPicked([]);
    setReplyTo(null);
    setQuote(null);
    await poll();
    list.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const remove = (m: ChatMessage) => {
    setActionsFor(null);
    confirm({
      message: m.memberId === meId ? "Delete this message for everyone?" : `Delete ${realName(m.memberId) ?? "this person"}'s message for everyone?`,
      confirmLabel: "Delete message",
      run: async () => {
        const res = await act("deleteMessage", { args: [id, m.id] });
        if (res.ok) poll();
        return res;
      },
    });
  };

  // The message box rides up with the keyboard.
  const keyboard = useKeyboardHeight();
  const lift = useAnimatedStyle(() => ({ height: Math.max(keyboard.value, insets.bottom) }));

  if (!page) return loadError ? <LoadError error={loadError} onRetry={load} title="Chat" /> : <ChatSkeleton groupId={id} />;
  const people = page.members.filter((x) => x.active).length;
  const canSend = (!!text.trim() || !!quote) && !sending && text.length <= MESSAGE_MAX;

  return (
    <Page bg={t.chatBg}>
      <PageHeader title={page.groupName} subtitle={`Chat · ${people} ${people === 1 ? "person" : "people"}`} fallback={`/groups/${id}`} />
      <FlatList
        ref={list}
        inverted
        data={items}
        keyExtractor={(x) => x.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onEndReached={loadOlder}
        onEndReachedThreshold={0.3}
        onScrollToIndexFailed={() => {}}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 12, flexGrow: 1, width: "100%", maxWidth: 672, alignSelf: "center" }}
        ListFooterComponent={
          <>{lines.length ? (
            loadingOlder ? (
              <ActivityIndicator color={t.credit700} style={{ marginVertical: 16 }} />
            ) : !hasMore ? (
              <T size={12} color={t.slate400} center style={{ marginVertical: 16 }}>
                This is the start of the group&apos;s chat.
              </T>
            ) : null
          ) : null}</>
        }
        renderItem={({ item }) =>
          item.kind === "day" ? (
            <View style={{ alignItems: "center", marginVertical: 12 }}>
              <View style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
                <T size={12} weight="500" color={t.slate400} ls={0}>
                  {item.label}
                </T>
              </View>
            </View>
          ) : item.kind === "event" ? (
            <EventLine e={item.e} groupId={id} onChange={poll} />
          ) : item.kind === "new" ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 12 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: t.credit300 }} />
              <T size={12} weight="600" color={t.credit700} ls={0}>
                New messages
              </T>
              <View style={{ flex: 1, height: 1, backgroundColor: t.credit300 }} />
            </View>
          ) : (
            <Bubble
              m={item.m}
              mine={item.m.memberId === meId}
              first={item.first}
              last={item.last}
              author={realName(item.m.memberId) ?? "Someone"}
              nameOf={nameOf}
              realName={realName}
              meId={meId}
              groupId={id}
              currency={page.currency}
              flash={flash === item.m.id}
              onReply={() => {
                setReplyTo(item.m);
                input.current?.focus();
              }}
              onActions={() => setActionsFor(item.m)}
              onJump={jumpTo}
            />
          )
        }
      />

      {/* Shown over the list, not inside it: the list is drawn flipped, which would turn this text backwards. */}
      {messages.length === 0 && (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center" }}>
          <EmptyChat />
        </View>
      )}
      {/* The message box. */}
      <View style={{ borderTopWidth: HAIR, borderTopColor: t.rule, backgroundColor: t.chatBg }}>
        <View style={{ width: "100%", maxWidth: 672, alignSelf: "center", paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10 }}>
          {tagOptions.length > 0 && (
            <View style={{ marginBottom: 8, borderRadius: 18, borderWidth: HAIR, borderColor: t.rule, backgroundColor: t.sheet, padding: 4, elevation: 6, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}>
              {tagOptions.map((m) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Tag ${m.name}`}
                  onPress={() => chooseTag(m)}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: pressed ? t.slate100 : "transparent" })}
                >
                  {m.id === EVERYONE ? (
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.amber100, alignItems: "center", justifyContent: "center" }}>
                      <T size={14} weight="700" color={t.amber800}>
                        @
                      </T>
                    </View>
                  ) : (
                    <Avatar name={m.name} id={m.id} size="sm" />
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T size={15} weight="600" numberOfLines={1}>
                      {m.name}
                    </T>
                    <T size={12} color={t.slate500} numberOfLines={1}>
                      {m.id === EVERYONE ? `Tag all ${people} people` : m.joined ? "Gets an alert" : "Hasn't joined Paynest, so no alert"}
                    </T>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
          {replyTo && (
            <Attachment onClear={() => setReplyTo(null)} label="Cancel reply">
              <T size={12} weight="600" color={t.credit700}>
                Replying to {nameOf(replyTo.memberId)}
              </T>
              <T size={13} color={t.slate600} numberOfLines={1}>
                {replyTo.deleted ? "Message deleted" : messageText(replyTo.body, realName) || quoteLabel(replyTo.quote)}
              </T>
            </Attachment>
          )}
          {quote && (
            <Attachment onClear={() => setQuote(null)} label="Remove the quoted item">
              <QuoteLine q={quote} currency={page.currency} />
            </Attachment>
          )}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quote an expense or payment"
              onPress={() => {
                tap();
                setPicker(true);
              }}
              style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.bubble : "transparent", transform: [{ scale: pressed ? 0.9 : 1 }] })}
            >
              <Icon name="plus" size={22} color={t.slate500} />
            </Pressable>
            <TextInput
              ref={input}
              value={text}
              onChangeText={(v) => {
                setText(v);
                setError("");
              }}
              onSelectionChange={(e) => setSel(e.nativeEvent.selection.end)}
              multiline
              maxLength={MESSAGE_MAX + 200}
              placeholder="Message · type @ to tag"
              placeholderTextColor={t.slate400}
              selectionColor={t.credit700}
              cursorColor={t.credit700}
              accessibilityLabel="Message"
              onKeyPress={(e) => {
                // On a computer browser, Enter sends (Shift+Enter for a new line).
                const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
                if (web && ne.key === "Enter" && !ne.shiftKey) {
                  (e as unknown as { preventDefault: () => void }).preventDefault();
                  if (tagOptions.length) chooseTag(tagOptions[0]!);
                  else send();
                }
              }}
              style={{
                flex: 1,
                minHeight: 42,
                maxHeight: 132,
                borderRadius: 21,
                backgroundColor: t.bubble,
                paddingHorizontal: 16,
                paddingTop: 10,
                paddingBottom: 10,
                fontFamily: fontFor("400"),
                fontSize: 16,
                color: t.ink,
                textAlignVertical: "center",
                ...(web ? ({ outlineStyle: "none" } as object) : null),
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              disabled={!canSend}
              onPress={send}
              style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: canSend ? t.mine : t.bubble, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed && canSend ? 0.9 : 1 }] })}
            >
              {sending ? <ActivityIndicator size="small" color={t.mineInk} /> : <Icon name="arrowUp" size={20} color={canSend ? t.mineInk : t.slate400} stroke={2.4} />}
            </Pressable>
          </View>
          {text.length > MESSAGE_MAX - 200 && (
            <T size={12} color={text.length > MESSAGE_MAX ? t.debit700 : t.slate500} style={{ marginTop: 4, textAlign: "right" }}>
              {text.length} / {MESSAGE_MAX}
            </T>
          )}
          <FormError error={error} style={{ marginTop: 8 }} />
        </View>
        <Animated.View style={lift} />
      </View>

      <MessageActions
        m={actionsFor}
        canDelete={!!actionsFor && !actionsFor.deleted && (actionsFor.memberId === meId || page.canModerate)}
        onClose={() => setActionsFor(null)}
        onReply={() => {
          const m = actionsFor;
          setActionsFor(null);
          if (m) setTimeout(() => (setReplyTo(m), input.current?.focus()), 250);
        }}
        onCopy={async () => {
          if (actionsFor) await Clipboard.setStringAsync(messageText(actionsFor.body, realName));
          setActionsFor(null);
        }}
        onDelete={() => actionsFor && remove(actionsFor)}
      />
      <QuotePicker
        open={picker}
        groupId={id}
        currency={page.currency}
        onClose={() => setPicker(false)}
        onPick={(q) => {
          tap();
          setQuote(q);
          setPicker(false);
        }}
      />
    </Page>
  );
}

function EmptyChat() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.credit50, alignItems: "center", justifyContent: "center" }}>
        <Icon name="chat" size={26} color={t.credit700} />
      </View>
      <T size={17} weight="600" style={{ marginTop: 16 }}>
        Start the conversation
      </T>
      <T size={14} color={t.slate500} center lh={1.45} style={{ marginTop: 4 }}>
        Ask about a bill, tag someone with @, or tap + to quote an expense.
      </T>
    </View>
  );
}

function Attachment({ children, onClear, label }: { children: React.ReactNode; onClear: () => void; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8, borderRadius: 16, borderLeftWidth: 2, borderLeftColor: t.credit600, backgroundColor: t.bubble, paddingLeft: 12, paddingRight: 6, paddingVertical: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onClear} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate200 : "transparent" })}>
        <Icon name="close" size={16} color={t.slate500} stroke={2.2} />
      </Pressable>
    </View>
  );
}

function quoteLabel(q: ChatQuote | null) {
  if (!q) return "";
  if (q.deleted && q.hidden) return q.kind === "expense" ? "An expense you're not part of" : "A payment you're not part of";
  if (q.deleted) return q.kind === "expense" ? "An expense (deleted)" : "A payment (deleted)";
  return q.kind === "expense" ? `🧾 ${q.description}` : `↔ ${q.from} paid ${q.to}`;
}

const shortDate = dateFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });

function QuoteLine({ q, currency }: { q: Quotable; currency: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      {q.kind === "expense" ? (
        <T size={20}>{categoryOf(q.category).icon}</T>
      ) : (
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.sky50, alignItems: "center", justifyContent: "center" }}>
          <Icon name="repeat" size={14} color={t.sky700} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14} weight="600" numberOfLines={1}>
          {q.kind === "expense" ? q.description : `${q.from} paid ${q.to}`}
        </T>
        <T size={12} color={t.slate500} numberOfLines={1}>
          {q.kind === "expense" ? `${q.paidBy} · ${shortDate(q.date)}` : `Payment · ${shortDate(q.date)}${q.note ? ` · ${q.note}` : ""}`}
        </T>
      </View>
      <T size={14} weight="600" num>
        {formatMoney(q.amount, currency)}
      </T>
    </View>
  );
}

/** A quoted expense or payment inside a message: a small card that opens it. */
function QuoteCard({ q, groupId, currency, mine }: { q: ChatQuote; groupId: string; currency: string; mine: boolean }) {
  const t = useTheme();
  if (q.deleted)
    return (
      <View style={{ marginBottom: 6, borderRadius: 16, backgroundColor: mine ? "rgba(255,255,255,0.1)" : t.bubbleCard, paddingHorizontal: 12, paddingVertical: 8 }}>
        <T size={13} color={mine ? t.mineInk : t.slate500} style={{ fontStyle: "italic", opacity: mine ? 0.75 : 1 }}>
          {q.hidden ? `Only the people in this ${q.kind} can see it` : `This ${q.kind} was deleted`}
        </T>
      </View>
    );
  const ink = mine ? t.mineInk : t.ink;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push((q.kind === "expense" ? `/groups/${groupId}/expenses/${q.id}` : `/groups/${groupId}`) as never)}
      style={({ pressed }) => ({ width: 272, maxWidth: "100%", marginBottom: 6, borderRadius: 16, backgroundColor: mine ? "rgba(255,255,255,0.12)" : t.bubbleCard, padding: 10, flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.8 : 1 })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: mine ? "rgba(255,255,255,0.15)" : t.bubble, alignItems: "center", justifyContent: "center" }}>
        {q.kind === "expense" ? <T size={18}>{categoryOf(q.category).icon}</T> : <Icon name="repeat" size={16} color={mine ? t.mineInk : t.sky700} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={15} weight="600" color={ink} numberOfLines={1}>
          {q.kind === "expense" ? q.description : `${q.from} paid ${q.to}`}
        </T>
        <T size={12} color={mine ? t.mineInk : t.slate500} numberOfLines={1} style={mine ? { opacity: 0.7 } : undefined}>
          {q.kind === "expense" ? `${q.paidBy} · ${shortDate(q.date)}` : `Payment · ${shortDate(q.date)}${q.note ? ` · ${q.note}` : ""}`}
        </T>
      </View>
      <T size={15} weight="600" color={ink} num>
        {formatMoney(q.amount, currency)}
      </T>
    </Pressable>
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
  flash,
  onReply,
  onActions,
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
  flash: boolean;
  onReply: () => void;
  onActions: () => void;
  onJump: (id: string) => void;
}) {
  const t = useTheme();
  const swipe = useRef<SwipeableMethods>(null);
  const bg = m.deleted ? "transparent" : mine ? t.mine : t.bubble;
  const border = m.deleted ? t.rule : bg;
  const fg = m.deleted ? t.slate400 : mine ? t.mineInk : t.ink;
  const R = 20;
  const small = 6;
  const corners = mine
    ? { borderTopRightRadius: first ? small : R, borderBottomRightRadius: last ? R : small }
    : { borderTopLeftRadius: first ? small : R, borderBottomLeftRadius: last ? R : small };

  const bubble = (
    <Pressable
      onLongPress={m.deleted ? undefined : () => (tap(true), onActions())}
      onPress={m.deleted || !web ? undefined : onActions}
      delayLongPress={300}
      style={{ borderRadius: R, ...corners, backgroundColor: bg, borderWidth: 1, borderColor: flash ? t.amber200 : border, paddingHorizontal: 14, paddingVertical: 8 }}
    >
      {m.deleted ? (
        <T size={15} color={fg} style={{ fontStyle: "italic" }}>
          Message deleted
        </T>
      ) : (
        <>
          {m.replyTo && (
            <Pressable onPress={() => onJump(m.replyTo!.id)} style={{ marginBottom: 6, borderRadius: 12, borderLeftWidth: 2, borderLeftColor: mine ? "rgba(255,255,255,0.6)" : t.credit600, backgroundColor: mine ? "rgba(255,255,255,0.12)" : t.bubbleCard, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T size={12} weight="600" color={mine ? t.mineInk : t.credit700} numberOfLines={1}>
                {nameOf(m.replyTo.memberId) ?? "Someone"}
              </T>
              <T size={13} color={mine ? t.mineInk : t.slate500} numberOfLines={1} style={mine ? { opacity: 0.8 } : undefined}>
                {m.replyTo.deleted ? "Message deleted" : messageText(m.replyTo.body, realName) || "Shared an item"}
              </T>
            </Pressable>
          )}
          {m.quote && <QuoteCard q={m.quote} groupId={groupId} currency={currency} mine={mine} />}
          {m.body ? (
            <T size={15} color={fg} lh={1.35} selectable={web}>
              {messageParts(m.body).map((p, i) =>
                p.type === "text" ? (
                  p.text
                ) : (
                  <T
                    key={i}
                    size={15}
                    weight="600"
                    color={mine ? t.mineInk : p.id === meId || p.id === EVERYONE ? t.tagMeInk : t.credit700}
                    style={mine ? { backgroundColor: "rgba(255,255,255,0.15)" } : p.id === meId || p.id === EVERYONE ? { backgroundColor: t.tagMe } : undefined}
                  >
                    {mine || p.id === meId || p.id === EVERYONE ? ` @${p.id === EVERYONE ? "everyone" : (realName(p.id) ?? "someone")} ` : `@${realName(p.id) ?? "someone"}`}
                  </T>
                ),
              )}
            </T>
          ) : null}
        </>
      )}
      {last && (
        <T size={11} color={mine && !m.deleted ? t.mineInk : t.slate400} style={{ marginTop: 2, textAlign: "right", opacity: mine && !m.deleted ? 0.7 : 1 }}>
          {chatTime(m.createdAt)}
        </T>
      )}
    </Pressable>
  );

  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, justifyContent: mine ? "flex-end" : "flex-start", marginTop: first ? 12 : 2 }}>
      {!mine && <View style={{ width: 28 }}>{last && <Avatar name={author} id={m.memberId} size="sm" />}</View>}
      <View style={{ maxWidth: "80%", alignItems: mine ? "flex-end" : "flex-start" }}>
        {!mine && first && (
          <T size={12} weight="600" color={t.slate500} style={{ marginBottom: 4, marginLeft: 12 }}>
            {author}
          </T>
        )}
        {m.deleted ? (
          bubble
        ) : (
          // Swipe a message to the right to reply to it.
          <Swipeable
            ref={swipe}
            friction={2}
            leftThreshold={56}
            overshootLeft={false}
            renderLeftActions={() => (
              <View style={{ width: 56, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
                  <Icon name="reply" size={16} color={t.slate600} />
                </View>
              </View>
            )}
            onSwipeableWillOpen={() => {
              tap();
              onReply();
              setTimeout(() => swipe.current?.close(), 60);
            }}
          >
            {bubble}
          </Swipeable>
        )}
      </View>
    </View>
  );
}

/** Long-press a message: reply, copy or delete. */
function MessageActions({ m, canDelete, onClose, onReply, onCopy, onDelete }: { m: ChatMessage | null; canDelete: boolean; onClose: () => void; onReply: () => void; onCopy: () => void; onDelete: () => void }) {
  const t = useTheme();
  const Item = ({ icon, label, onPress, danger }: { icon: "reply" | "copy" | "trash"; label: string; onPress: () => void; danger?: boolean }) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: pressed ? (danger ? t.debit50 : t.slate100) : "transparent" })}>
      <Icon name={icon} size={20} color={danger ? t.debit700 : t.ink} />
      <T size={16} weight={danger ? "600" : "400"} color={danger ? t.debit700 : t.ink}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <Sheet open={!!m} onClose={onClose}>
      <Item icon="reply" label="Reply" onPress={onReply} />
      {!!m?.body && <Item icon="copy" label="Copy text" onPress={onCopy} />}
      {canDelete && <Item icon="trash" label="Delete for everyone" onPress={onDelete} danger />}
    </Sheet>
  );
}

/** A sheet listing recent expenses and payments to quote. */
function QuotePicker({ open, groupId, currency, onClose, onPick }: { open: boolean; groupId: string; currency: string; onClose: () => void; onPick: (q: Quotable) => void }) {
  const t = useTheme();
  const { getToken } = useSession();
  const [items, setItems] = useState<Quotable[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (!open) return;
    setSearch("");
    (async () => {
      try {
        const { res, body } = await request(`/api/v1/groups/${groupId}/chat/quotable`, await getToken());
        if (!res.ok) throw new Error();
        setItems(body.items);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    })();
  }, [open, groupId, getToken]);
  const q = search.trim().toLowerCase();
  const shown = (items ?? []).filter((i) => !q || (i.kind === "expense" ? i.description : `${i.from} ${i.to} ${i.note ?? ""}`).toLowerCase().includes(q));
  return (
    <Sheet open={open} onClose={onClose} title="Quote in chat">
      <Field value={search} onChangeText={setSearch} placeholder="Search expenses and payments" />
      <View style={{ marginTop: 8 }}>
        {failed ? (
          <T size={14} color={t.debit700} center style={{ paddingVertical: 24 }}>
            Couldn&apos;t load. Check your internet and try again.
          </T>
        ) : items === null ? (
          <QuoteBones />
        ) : shown.length === 0 ? (
          <T size={14} color={t.slate500} center style={{ paddingVertical: 24 }}>
            {items.length ? "Nothing matches." : "No expenses or payments yet."}
          </T>
        ) : (
          shown.slice(0, 40).map((i) => (
            <Pressable key={`${i.kind}-${i.id}`} accessibilityRole="button" onPress={() => onPick(i)} style={({ pressed }) => ({ borderRadius: 14, paddingHorizontal: 8, paddingVertical: 10, backgroundColor: pressed ? t.slate100 : "transparent" })}>
              <QuoteLine q={i} currency={currency} />
            </Pressable>
          ))
        )}
      </View>
    </Sheet>
  );
}
