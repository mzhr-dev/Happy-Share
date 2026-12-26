import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { categoryOf } from "@shared/categories";
import { formatMoney, toMajorString } from "@shared/money";
import { canManage } from "@shared/roles";
import { Segmented } from "@/components/form";
import { Sheet } from "@/components/sheet";
import { SwipeRow } from "@/components/swipe-row";
import { GroupSkeleton } from "@/components/skeletons";
import { Avatar, Balance, BottomAction, Button, Card, Chevron, GroupLabel, HAIR, Icon, IconButton, ListCard, LoadError, Notice, Page, PageHeader, Row, Screen, SectionTitle, T } from "@/components/ui";
import { useAct, useApi, type GroupExpense, type GroupPayment, type GroupResponse } from "@/lib/api";
import { monthOf, shortDate } from "@/lib/format";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

type Ctx = { data: GroupResponse; id: string; cur: string; meId: string; name: (mid: string) => string };

export default function GroupScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const [show, setShow] = useState(30);
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=${show}`);
  const [tab, setTab] = useState<"expenses" | "balances">("expenses");
  const [menu, setMenu] = useState(false);
  const data = q.data;
  const ctx = useMemo<Ctx | null>(() => {
    if (!data) return null;
    const names = new Map(data.members.map((m) => [m.id, m.name]));
    const meId = data.me.memberId;
    return { data, id, cur: data.group.currency, meId, name: (mid: string) => (mid === meId ? "You" : names.get(mid) ?? "Someone") };
  }, [data, id]);

  if (!ctx) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <GroupSkeleton />;
  const { group } = ctx.data;
  const active = ctx.data.members.filter((m) => m.active).length;
  const isNew = ctx.data.expenseCount === 0 && ctx.data.payments.length === 0;
  const manages = canManage(ctx.data.me.role);
  const waiting = ctx.data.waiting;

  return (
    <Page>
      <PageHeader
        title={group.icon ? `${group.icon} ${group.name}` : group.name}
        subtitle={`${active} ${active === 1 ? "person" : "people"}`}
        right={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {isNew && <IconButton name="chat" label="Chat" badge={ctx.data.chatUnread} onPress={() => router.push(`/groups/${id}/chat`)} />}
            <IconButton name="more" label="More" onPress={() => setMenu(true)} />
          </View>
        }
      />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={130}>
        {sent || waiting > 0 ? (
          <View style={{ marginBottom: 16 }}>
            <Notice tone={manages ? "amber" : "sky"} action={manages ? "Review" : "View"} onPress={() => router.push(`/groups/${id}/approvals`)}>
              {manages ? "🔔  " : "⏳  "}
              {manages ? (
                <T size={14} weight="700" color="#78350f">{`${waiting} ${waiting === 1 ? "change" : "changes"}`}</T>
              ) : sent ? (
                <T size={14} weight="700" color="#075985">Sent for approval.</T>
              ) : (
                <T size={14} weight="700" color="#075985">{`${waiting} ${waiting === 1 ? "request" : "requests"}`}</T>
              )}
              {manages
                ? " waiting for your approval"
                : sent
                  ? ` An admin or manager will review it${waiting > 1 ? `, with your ${waiting - 1} other ${waiting === 2 ? "request" : "requests"}` : ""}.`
                  : " waiting for approval"}
            </Notice>
          </View>
        ) : null}
        {isNew ? (
          <GettingStarted id={id} alone={active < 2} />
        ) : (
          <>
            <Summary {...ctx} />
            <View style={{ marginTop: 20, marginBottom: 16 }}>
              <Segmented
                value={tab}
                onChange={(v) => (v === "chat" ? router.push(`/groups/${id}/chat`) : setTab(v))}
                options={[
                  { value: "expenses", label: "Expenses" },
                  { value: "balances", label: "Balances" },
                  { value: "chat", label: "Chat", badge: ctx.data.chatUnread },
                ]}
              />
            </View>
            {tab === "expenses" ? <Timeline {...ctx} onMore={() => setShow((s) => s + 50)} loadingMore={q.refreshing} /> : <Balances {...ctx} />}
          </>
        )}
      </Screen>
      <BottomAction label="Add expense" onPress={() => router.push(`/groups/${id}/expense`)} />
      <GroupMenu open={menu} onClose={() => setMenu(false)} id={id} repeating={ctx.data.repeatingCount} isAdmin={ctx.data.me.role === "admin"} waiting={waiting} manages={manages} />
    </Page>
  );
}

/** Everything that isn't daily use lives behind one ⋯ button. */
function GroupMenu({ open, onClose, id, repeating, isAdmin, waiting, manages }: { open: boolean; onClose: () => void; id: string; repeating: number; isAdmin: boolean; waiting: number; manages: boolean }) {
  const t = useTheme();
  const items = [
    { href: `/groups/${id}/settings`, icon: "⚙️", label: "Settings & people" },
    { href: `/groups/${id}/approvals`, icon: "✅", label: `${manages ? "Approvals" : "My requests"}${waiting ? ` (${waiting})` : ""}` },
    { href: `/groups/${id}/recurring`, icon: "🔁", label: `Repeating bills${repeating ? ` (${repeating})` : ""}` },
    { href: `/groups/${id}/report`, icon: "📊", label: "Monthly report" },
    { href: `/groups/${id}/activity`, icon: "🕘", label: "Change history" },
  ];
  const go = (href: string) => {
    onClose();
    setTimeout(() => router.push(href as never), 120);
  };
  return (
    <Sheet open={open} onClose={onClose}>
      {items.map((it) => (
        <Pressable key={it.href} onPress={() => go(it.href)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: pressed ? t.slate100 : "transparent" })}>
          <T size={17} lh={1.3}>
            {it.icon}
          </T>
          <T size={16} style={{ flex: 1 }}>
            {it.label}
          </T>
          <Chevron />
        </Pressable>
      ))}
      {isAdmin && (
        <>
          <View style={{ marginHorizontal: 8, marginVertical: 4, borderTopWidth: HAIR, borderTopColor: t.rule }} />
          <Pressable onPress={() => go(`/groups/${id}/settings?delete=1`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: pressed ? t.debit50 : "transparent" })}>
            <Icon name="trash" size={18} color={t.debit700} />
            <T size={16} weight="600" color={t.debit700}>
              Delete group
            </T>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

/** A brand-new group: show what to do first instead of empty lists. */
function GettingStarted({ id, alone }: { id: string; alone: boolean }) {
  const t = useTheme();
  const Step = ({ n, done, on, title, hint, href }: { n: string; done?: boolean; on: boolean; title: string; hint: string; href: string }) => (
    <Pressable
      onPress={() => {
        tap();
        router.push(href as never);
      }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 16, borderWidth: HAIR, borderColor: on || pressed ? t.credit700 : t.rule, backgroundColor: on ? (t.dark ? t.credit50 : "rgba(239,251,234,0.5)") : t.sheet, padding: 16 })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: on ? t.credit700 : done ? t.credit100 : t.slate100 }}>
        <T size={15} weight="700" color={on ? t.onAccent : done ? t.credit800 : t.slate500}>
          {done ? "✓" : n}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <T size={16} weight="600">
          {title}
        </T>
        <T size={14} color={t.slate500}>
          {hint}
        </T>
      </View>
      <T size={18} color={t.slate400}>
        ›
      </T>
    </Pressable>
  );
  return (
    <Card pad={24}>
      <T size={26} weight="600">
        Set up your group
      </T>
      <T size={16} color={t.slate600} style={{ marginTop: 4 }}>
        Two steps, then Paynest works out who owes whom.
      </T>
      <View style={{ marginTop: 20, gap: 12 }}>
        <Step n="1" done={!alone} on={alone} title="Invite friends" hint={alone ? "Share a link on WhatsApp, or just add their names." : "Done. Add more any time."} href={`/groups/${id}/settings`} />
        <Step n="2" on={!alone} title="Add your first expense" hint="Groceries, rent, a bill: whatever someone paid for." href={`/groups/${id}/expense`} />
      </View>
    </Card>
  );
}

const settleHref = (id: string, tr?: { from: string; to: string; amount: number }) =>
  tr ? `/groups/${id}/settle?from=${tr.from}&to=${tr.to}&amount=${toMajorString(tr.amount)}` : `/groups/${id}/settle`;

/** One clear answer at the top: what do I owe, or what do I get back, and the next step. */
function Summary({ data, meId, id, cur, name }: Ctx) {
  const t = useTheme();
  const mine = data.members.find((m) => m.id === meId)?.balance ?? 0;
  const mineT = data.transfers.filter((x) => x.from === meId || x.to === meId);
  const tone = mine < 0 ? t.debit700 : mine > 0 ? t.credit700 : t.ink;
  const pill = mine < 0 ? [t.debit50, t.debit700] : mine > 0 ? [t.credit50, t.credit800] : [t.slate100, t.slate600];
  return (
    <Card pad={24}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <T size={15} weight="500" color={t.slate600}>
          {mine < 0 ? "You owe" : mine > 0 ? "You get back" : "Your balance"}
        </T>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: pill[0] }}>
          <T size={12} weight="600" color={pill[1]} ls={0}>
            {mine === 0 ? "All settled" : `${mineT.length} ${mineT.length === 1 ? "payment" : "payments"} to clear`}
          </T>
        </View>
      </View>
      <T size={44} weight="600" color={tone} num lh={1.05} adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 8 }}>
        {formatMoney(Math.abs(mine), cur)}
      </T>
      {mine === 0 && (
        <T size={14} color={t.slate500} style={{ marginTop: 8 }}>
          {formatMoney(data.totalSpent, cur)} spent in this group so far.
        </T>
      )}
      {mineT.length > 0 && (
        <View style={{ marginTop: 20, paddingTop: 16, borderTopWidth: HAIR, borderTopColor: t.rule, gap: 10 }}>
          {mineT.map((x, i) => {
            const other = x.from === meId ? x.to : x.from;
            return (
              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={data.members.find((m) => m.id === other)?.name ?? "?"} id={other} size="sm" />
                <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                  {x.from === meId ? `You pay ${name(x.to)}` : `${name(x.from)} pays you`}
                </T>
                <T size={15} weight="600" num ls={0}>
                  {formatMoney(x.amount, cur)}
                </T>
              </View>
            );
          })}
        </View>
      )}
      {mineT.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Button label={mine < 0 ? "Settle up" : "Record a payment I got"} kind={mine < 0 ? "primary" : "secondary"} onPress={() => router.push(settleHref(id, mineT[0]) as never)} />
        </View>
      )}
    </Card>
  );
}

type Item = { kind: "expense"; date: string; at: string; e: GroupExpense } | { kind: "payment"; date: string; at: string; s: GroupPayment };

/** Expenses and payments in one list, newest first, grouped by month. */
function Timeline(ctx: Ctx & { onMore: () => void; loadingMore: boolean }) {
  const { data } = ctx;
  const rows: Item[] = [
    ...data.expenses.map((e) => ({ kind: "expense" as const, date: e.date, at: e.createdAt, e })),
    ...data.payments.map((s) => ({ kind: "payment" as const, date: s.date, at: s.createdAt, s })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  const byMonth = new Map<string, Item[]>();
  for (const r of rows) {
    const k = monthOf(r.date);
    byMonth.set(k, [...(byMonth.get(k) ?? []), r]);
  }
  return (
    <View style={{ gap: 20 }}>
      {[...byMonth].map(([month, list]) => (
        <View key={month}>
          <GroupLabel>{month}</GroupLabel>
          <ListCard>{list.map((r) => (r.kind === "expense" ? <ExpenseRow key={r.e.id} e={r.e} {...ctx} /> : <PaymentRow key={r.s.id} s={r.s} {...ctx} />))}</ListCard>
        </View>
      ))}
      {data.hasMore && <Button label="Show older" kind="secondary" onPress={ctx.onMore} busy={ctx.loadingMore} />}
    </View>
  );
}

function Tile({ children, bg }: { children: React.ReactNode; bg: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <T size={22} lh={1.2}>
        {children}
      </T>
    </View>
  );
}

function ExpenseRow({ e, meId, id, cur, name }: Ctx & { e: GroupExpense }) {
  const t = useTheme();
  const paid = e.payers.find((p) => p.memberId === meId)?.amount ?? 0;
  const share = e.splits.find((s) => s.memberId === meId)?.amount ?? 0;
  const net = paid - share;
  const who = e.payers.length === 0 ? "Paid from the old group fund" : e.payers.length === 1 ? `${name(e.payers[0].memberId)} paid` : `${e.payers.length} people paid`;
  return (
    <Row onPress={() => router.push(`/groups/${id}/expenses/${e.id}`)}>
      <Tile bg={t.slate100}>{categoryOf(e.category).icon}</Tile>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={16} weight="500" numberOfLines={1}>
          {e.repeating ? "🔁 " : ""}
          {e.description}
        </T>
        <T size={13} color={t.slate500} numberOfLines={1}>
          {who} {formatMoney(e.amount, cur)}, {shortDate(e.date)}
        </T>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {paid === 0 && share === 0 ? (
          <T size={12} color={t.slate400}>
            not in this
          </T>
        ) : e.payers.length === 0 || net === 0 ? (
          <>
            <T size={11} color={t.slate500}>
              your share
            </T>
            <T size={14} weight="600" color={t.slate700} num ls={0}>
              {formatMoney(share, cur)}
            </T>
          </>
        ) : (
          <>
            <T size={11} color={t.slate500}>
              {net > 0 ? "you get back" : "you owe"}
            </T>
            <T size={14} weight="600" color={net > 0 ? t.credit700 : t.debit700} num ls={0}>
              {formatMoney(Math.abs(net), cur)}
            </T>
          </>
        )}
      </View>
    </Row>
  );
}

function PaymentRow({ s, id, cur, name }: Ctx & { s: GroupPayment }) {
  const t = useTheme();
  const act = useAct();
  return (
    <SwipeRow message="Delete this payment? Balances will change back." onDelete={() => act("deleteSettlement", { args: [id, s.id] })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: t.dark ? t.credit50 : "#f7fdf4" }}>
        <Tile bg={t.credit100}>🤝</Tile>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={16} weight="500" numberOfLines={1}>
            {name(s.from)} paid {name(s.to) === "You" ? "you" : name(s.to)}
          </T>
          <T size={13} color={t.slate500} numberOfLines={1}>
            Payment, {shortDate(s.date)}
            {s.note ? `: ${s.note}` : ""}
          </T>
        </View>
        <T size={14} weight="600" color={t.slate700} num ls={0}>
          {formatMoney(s.amount, cur)}
        </T>
      </View>
    </SwipeRow>
  );
}

function Balances({ data, meId, id, cur, name }: Ctx) {
  const t = useTheme();
  const people = data.members.filter((m) => m.active || m.balance !== 0).sort((a, b) => b.balance - a.balance);
  return (
    <View style={{ gap: 24 }}>
      <View>
        <SectionTitle style={{ marginBottom: 4 }}>To settle up</SectionTitle>
        {data.transfers.length === 0 ? (
          <Card style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
            <T size={15} color={t.slate600} center>
              ✅ Everyone is settled up. Nobody owes anything.
            </T>
          </Card>
        ) : (
          <>
            <T size={14} color={t.slate500} style={{ marginBottom: 8 }}>
              The fewest payments that clear everything. Tap “Mark as paid” once the money is handed over.
            </T>
            <ListCard>
              {data.transfers.map((x, i) => {
                const mine = x.from === meId || x.to === meId;
                return (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: mine ? (t.dark ? t.credit50 : "#f5fcf1") : undefined }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T size={15}>
                        <T size={15} weight="600">
                          {name(x.from)}
                        </T>
                        {x.from === meId ? " pay " : " pays "}
                        <T size={15} weight="600">
                          {name(x.to) === "You" ? "you" : name(x.to)}
                        </T>
                      </T>
                      <T size={16} weight="700" num ls={0}>
                        {formatMoney(x.amount, cur)}
                      </T>
                    </View>
                    <Button label="Mark as paid" kind="secondary" size="sm" full={false} style={{ paddingHorizontal: 12 }} onPress={() => router.push(settleHref(id, x) as never)} />
                  </View>
                );
              })}
            </ListCard>
          </>
        )}
      </View>
      <View>
        <SectionTitle style={{ marginBottom: 4 }}>Everyone</SectionTitle>
        <T size={14} color={t.slate500} style={{ marginBottom: 8 }}>
          Tap a person for their statement: every expense and payment, ready to share.
        </T>
        <ListCard>
          {people.map((m) => (
            <Row key={m.id} onPress={() => (tap(), router.push(`/groups/${id}/statement/${m.id}`))} style={{ paddingVertical: 12 }}>
              <Avatar name={m.name} id={m.id} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={16} weight="500" numberOfLines={1}>
                  {m.name}
                  {m.id === meId ? <T size={16} color={t.slate400}> (you)</T> : null}
                </T>
                <T size={12} color={t.slate500}>
                  {m.balance > 0 ? "gets back" : m.balance < 0 ? "owes" : "settled up"} · statement
                </T>
              </View>
              <Balance amount={m.balance} currency={cur} />
              <Chevron />
            </Row>
          ))}
        </ListCard>
      </View>
    </View>
  );
}
