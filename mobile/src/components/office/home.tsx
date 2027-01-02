import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categoryOf, guessCategory } from "@shared/categories";
import { dateFormat } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { dayLabel, headline, ledgerText, monthlyCost, sharedWords, staffLine, type Ledger, type LedgerRow } from "@shared/office";
import { monthLabel } from "@shared/report";
import { canManage, needsApproval, roleLabel } from "@shared/roles";
import type { SalaryOverview } from "@shared/salary";
import { describeSchedule } from "@shared/schedule";
import { Field, todayISO } from "@/components/form";
import { MonthNav } from "@/components/month-nav";
import { Sheet, useConfirm } from "@/components/sheet";
import { LedgerBones, RepeatingBones, StaffBones } from "@/components/skeletons";
import { Avatar, Button, Card, Chevron, EmptyState, Fade, FormError, HAIR, Icon, IconButton, ListCard, Notice, Page, PageHeader, Row, Screen, SectionTitle, T } from "@/components/ui";
import { Tabs, type Tab } from "./tabs";
import { useAct, useApi, type GroupResponse, type RecurringResponse } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

type Action = { label: string; href: string };

/** An office: its ledger, staff and repeating expenses, each one tap away. Staff see their own side of it. */
export function OfficeHome({ id, g, sent }: { id: string; g: GroupResponse; sent?: React.ReactNode }) {
  const params = useLocalSearchParams<{ tab?: string }>();
  const manages = canManage(g.me.role);
  const tab: Tab = manages && (params.tab === "staff" || params.tab === "repeating") ? params.tab : "ledger";
  const [menu, setMenu] = useState(false);
  const earnsCommission = g.staff?.find((p) => p.id === g.me.memberId)?.percent != null;
  const actions: Action[] =
    tab === "staff"
      ? [{ label: "Add staff", href: `/groups/${id}/staff/new` }]
      : tab === "repeating"
        ? [{ label: "Repeating expense", href: `/groups/${id}/expense?repeat=monthly` }]
        : [{ label: "Expense", href: `/groups/${id}/expense` }, ...(manages || earnsCommission ? [{ label: "Income", href: `/groups/${id}/income/new` }] : [])];
  const notice = sent ?? (manages && g.waiting > 0 ? <Waiting id={id} n={g.waiting} /> : null);
  const top = notice ? <View style={{ marginBottom: 16 }}>{notice}</View> : null;
  return (
    <Page>
      <PageHeader title={g.group.icon ? `${g.group.icon} ${g.group.name}` : g.group.name} right={<IconButton name="more" label="More" onPress={() => setMenu(true)} />} />
      <Tabs id={id} tab={tab} manages={manages} meId={g.me.memberId} unread={g.chatUnread} />
      {tab === "ledger" ? <LedgerTab id={id} g={g} top={top} /> : tab === "staff" ? <StaffTab id={id} g={g} top={top} /> : <RepeatingTab id={id} g={g} top={top} />}
      <Actions actions={actions} />
      <Menu open={menu} onClose={() => setMenu(false)} id={id} manages={manages} waiting={g.waiting} oldBalances={g.transfers.length > 0} />
    </Page>
  );
}

function Waiting({ id, n }: { id: string; n: number }) {
  const t = useTheme();
  return (
    <Notice tone="amber" action="Review" onPress={() => router.push(`/groups/${id}/approvals`)}>
      {"🔔  "}
      <T size={14} weight="700" color={t.amber900}>{`${n} ${n === 1 ? "request" : "requests"}`}</T>
      {" from staff to approve"}
    </Notice>
  );
}

function Actions({ actions }: { actions: Action[] }) {
  const insets = useSafeAreaInsets();
  return (
    <Fade>
      <View style={{ flexDirection: "row", gap: 12, paddingTop: 32, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom + 8), width: "100%", maxWidth: 672, alignSelf: "center" }}>
        {actions.map((a, i) => (
          <View key={a.href} style={{ flex: 1 }}>
            <Button label={a.label} icon="plus" size="lg" kind={i ? "secondary" : "primary"} shadow={!i} onPress={() => router.push(a.href as never)} />
          </View>
        ))}
      </View>
    </Fade>
  );
}

function Menu({ open, onClose, id, manages, waiting, oldBalances }: { open: boolean; onClose: () => void; id: string; manages: boolean; waiting: number; oldBalances: boolean }) {
  const t = useTheme();
  const items = [
    { href: `/groups/${id}/approvals`, icon: "✅", label: `${manages ? "Approvals" : "My requests"}${waiting ? ` (${waiting})` : ""}` },
    { href: `/groups/${id}/activity`, icon: "🕘", label: "Change history" },
    ...(oldBalances ? [{ href: `/groups/${id}/balances`, icon: "🤝", label: "Old balances" }] : []),
    { href: `/groups/${id}/settings`, icon: "⚙️", label: "Office settings" },
  ];
  return (
    <Sheet open={open} onClose={onClose}>
      {items.map((it) => (
        <Pressable
          key={it.href}
          onPress={() => {
            onClose();
            setTimeout(() => router.push(it.href as never), 120);
          }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: pressed ? t.slate100 : "transparent" })}
        >
          <T size={17} lh={1.3}>
            {it.icon}
          </T>
          <T size={16} style={{ flex: 1 }}>
            {it.label}
          </T>
          <Chevron />
        </Pressable>
      ))}
    </Sheet>
  );
}

// ---------- Ledger ----------

function LedgerTab({ id, g, top }: { id: string; g: GroupResponse; top: React.ReactNode }) {
  const [month, setMonth] = useState<string | null>(null);
  const q = useApi<Ledger>(`/api/v1/groups/${id}/ledger${month ? `?month=${month}` : ""}`);
  const l = q.data;
  const manages = canManage(g.me.role);
  const lines = l?.days.length ?? 0;
  // Nothing written down yet: show how to start instead of a page of zeros.
  const starting = !!l?.fresh && manages && l.month === l.thisMonth;
  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={130}>
      {top}
      {!l ? (
        q.error ? <Retry error={q.error} onRetry={q.reload} /> : <LedgerBones manages={manages} />
      ) : (
        <>
          {starting ? (
            <Start id={id} hasStaff={l.staffCount > 0} />
          ) : (
            <>
              <MonthNav month={l.month} thisMonth={l.thisMonth} onChange={setMonth} />
              {l.totals ? <MonthCard l={l} /> : <MyPayCard l={l} id={id} />}
            </>
          )}
          {l.month === l.thisMonth && <QuickAdd id={id} g={g} />}
          {lines ? (
            <Book l={l} onMonth={setMonth} />
          ) : starting ? null : (
            <View style={{ marginTop: 20 }}>
              <EmptyState icon="📒" title={`Nothing in ${monthLabel(l.month)} yet`}>
                {manages ? "Income, expenses and pay show up here, day by day." : "Expenses you added, income you brought in and money you got show up here. Only managers see the whole book."}
              </EmptyState>
            </View>
          )}
          <Categories l={l} />
          {manages && lines > 0 && (
            <View style={{ marginTop: 24 }}>
              <Button label="Share on WhatsApp" kind="secondary" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(ledgerText(l))}`)} />
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function Retry({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <FormError error={error} />
      <Button label="Try again" kind="secondary" onPress={onRetry} />
    </View>
  );
}

/** The month at a glance: what came in, where it went, and what's left. */
function MonthCard({ l }: { l: Ledger }) {
  const t = useTheme();
  const x = l.totals!;
  const m = (n: number) => formatMoney(n, l.currency);
  const head = headline(x);
  const bar = [
    { n: x.expenses, c: t.slate600 },
    { n: x.pay, c: t.credit300 },
    { n: x.left, c: t.credit700 },
  ].filter((b) => b.n > 0);
  const Item = ({ dot, label, hint, value }: { dot?: string; label: string; hint?: string; value: string }) => (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ marginTop: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: dot, borderWidth: dot ? 0 : 1.5, borderColor: t.slate400 }} />
      <View style={{ flex: 1 }}>
        <T size={15}>{label}</T>
        {hint ? (
          <T size={13} color={t.slate500}>
            {hint}
          </T>
        ) : null}
      </View>
      <T size={15} weight="600" num ls={0}>
        {value}
      </T>
    </View>
  );
  return (
    <Card pad={20}>
      <T size={15} color={t.slate600}>
        {head.label}
      </T>
      <T size={42} weight="600" color={head.bad ? t.debit700 : t.ink} num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
        {m(head.amount)}
      </T>
      <View style={{ marginTop: 20, height: 12, borderRadius: 6, overflow: "hidden", flexDirection: "row", gap: 3, backgroundColor: t.slate100 }}>
        {bar.map((b) => (
          <View key={b.c} style={{ flex: b.n, backgroundColor: b.c }} />
        ))}
      </View>
      <View style={{ marginTop: 16, gap: 10 }}>
        <Item label="Money in" value={m(x.income)} />
        <Item dot={t.slate600} label="Expenses" hint={x.staff ? `staff cover ${m(x.staff)} more` : undefined} value={`− ${m(x.expenses)}`} />
        <Item dot={t.credit300} label="Staff pay" hint={x.toPay ? `${m(x.toPay)} still to hand over` : undefined} value={`− ${m(x.pay)}`} />
      </View>
    </Card>
  );
}

function MyPayCard({ l, id }: { l: Ledger; id: string }) {
  const t = useTheme();
  const mine = l.mine!;
  const s = mine.sheet;
  return (
    <Card pad={20} onPress={() => router.push(`/groups/${id}/salary/${mine.memberId}?month=${l.month}`)}>
      <T size={15} color={t.slate600}>
        {s.left < 0 ? "Taken more than earned" : "Still to get"}
      </T>
      <T size={42} weight="600" color={s.left < 0 ? t.debit700 : t.ink} num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(Math.abs(s.left), l.currency)}
      </T>
      <T size={14} weight="600" color={t.credit700} style={{ marginTop: 12 }}>
        {s.salary === null && !s.left && mine.percent === null ? "Your pay hasn't been set yet" : "See how it adds up"}
      </T>
    </Card>
  );
}

/** One line to write down what was bought today, without leaving the ledger. */
function QuickAdd({ id, g }: { id: string; g: GroupResponse }) {
  const act = useAct();
  const [what, setWhat] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const approval = needsApproval(g.group, g.me.role);
  const save = async () => {
    setError(undefined);
    if (!what.trim()) return setError("Write what was bought.");
    setBusy(true);
    const r = await act("saveExpense", { args: [id, ""], input: { description: what, amount, category: guessCategory(what) ?? "general", date: todayISO(), splitType: "equal", payers: [{ memberId: g.me.memberId, amount }], splits: [], repeat: "none", office: { ownMoney: false, percent: 0, members: [] } } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    success();
    setWhat("");
    setAmount("");
    if (r.go?.includes("sent=1")) router.setParams({ sent: "1" });
  };
  return (
    <Card style={{ marginTop: 16, padding: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field value={what} onChangeText={setWhat} maxLength={120} placeholder="Bought today" accessibilityLabel="What was bought today" />
        </View>
        <View style={{ width: 92 }}>
          <Field value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Amount" />
        </View>
        <Button label={busy ? "…" : approval ? "Send" : "Add"} full={false} onPress={save} disabled={busy} style={{ paddingHorizontal: 18, alignSelf: "center" }} />
      </View>
      {error ? <FormError error={error} style={{ marginTop: 8 }} /> : null}
    </Card>
  );
}

/** The book itself, day by day. */
function Book({ l, onMonth }: { l: Ledger; onMonth: (month: string) => void }) {
  const t = useTheme();
  const m = (n: number) => formatMoney(n, l.currency);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <View style={{ marginTop: 20, gap: 20 }}>
      {l.days.map((d, i) => (
        <View key={d.day}>
          {d.day.slice(0, 7) !== (l.days[i - 1]?.day.slice(0, 7) ?? l.month) && <SectionTitle style={{ marginBottom: 12, marginTop: i ? 16 : 0 }}>{monthLabel(d.day.slice(0, 7))}</SectionTitle>}
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12, marginBottom: 8, paddingHorizontal: 4 }}>
            <T size={14} weight="600" color={t.slate600} style={{ flex: 1 }}>
              {dayLabel(d.day, today)}
            </T>
            {d.income > 0 && (
              <T size={13} color={t.credit700} num ls={0}>
                In {m(d.income)}
              </T>
            )}
            {d.expenses > 0 && (
              <T size={13} color={t.slate500} num ls={0}>
                Out {m(d.expenses)}
              </T>
            )}
          </View>
          <ListCard>
            {d.rows.map((r) => (
              <BookRow key={r.type + r.id} r={r} m={m} />
            ))}
          </ListCard>
        </View>
      ))}
      {l.more ? <Button label={`See all of ${monthLabel(l.more)}`} kind="secondary" onPress={() => onMonth(l.more!)} /> : null}
    </View>
  );
}

function BookRow({ r, m }: { r: LedgerRow; m: (n: number) => string }) {
  const t = useTheme();
  const isIn = r.type === "income";
  return (
    <Row onPress={r.path ? () => router.push(r.path as never) : undefined} style={{ paddingVertical: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: isIn ? t.credit50 : t.slate100, alignItems: "center", justifyContent: "center" }}>
        <T size={20} lh={1.2}>
          {r.icon}
        </T>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={16} weight="500" numberOfLines={1}>
          {r.repeating ? "🔁 " : ""}
          {r.title}
        </T>
        <T size={13} color={t.slate500} numberOfLines={1}>
          {r.sub}
        </T>
      </View>
      <T size={15} weight="600" num ls={0} color={isIn ? t.credit700 : r.type === "pay" ? t.slate500 : t.ink}>
        {r.between ? "" : isIn ? "+ " : "− "}
        {m(r.amount)}
      </T>
    </Row>
  );
}

function Categories({ l }: { l: Ledger }) {
  const t = useTheme();
  if (!l.categories.length) return null;
  const max = Math.max(1, ...l.categories.map((c) => c.amount));
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle style={{ marginBottom: 8 }}>Where it went</SectionTitle>
      <Card style={{ padding: 20, gap: 14 }}>
        {l.categories.map((c) => (
          <View key={c.key}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                {c.icon} {c.label}
              </T>
              <T size={15} weight="600" num ls={0}>
                {formatMoney(c.amount, l.currency)}
              </T>
            </View>
            <View style={{ marginTop: 6, height: 6, borderRadius: 3, backgroundColor: t.slate100 }}>
              <View style={{ width: `${Math.max(2, (c.amount / max) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: t.slate600 }} />
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

/** A new office: what to set up, in the order it pays off. */
function Start({ id, hasStaff }: { id: string; hasStaff: boolean }) {
  const t = useTheme();
  const steps = [
    { href: `/groups/${id}/staff/new`, done: hasStaff, title: "Add your staff", hint: "Each person's job, and whether they earn a salary, commission or both." },
    { href: `/groups/${id}/expense?repeat=monthly`, done: false, title: "List what repeats", hint: "Rent, internet, cleaning. They're written down by themselves on their day." },
    { href: `/groups/${id}/income/new`, done: false, title: "Write down your first income", hint: "A sale or a client's payment. Commission is worked out for you." },
  ];
  return (
    <View>
      <T size={24} weight="600">
        Open your office&apos;s book
      </T>
      <T size={15} color={t.slate600} style={{ marginTop: 4, marginBottom: 12 }}>
        Write down what comes in and goes out each day. Paynest keeps everyone&apos;s pay up to date from it.
      </T>
      <ListCard>
        {steps.map((s) => (
          <Row key={s.href} onPress={() => (tap(), router.push(s.href as never))}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: s.done ? t.credit100 : undefined, borderWidth: s.done ? 0 : 1.5, borderColor: t.slate300 }}>{s.done && <Icon name="check" size={16} color={t.credit800} stroke={3} />}</View>
            <View style={{ flex: 1 }}>
              <T size={16} weight="600">
                {s.title}
              </T>
              <T size={14} color={t.slate500}>
                {s.hint}
              </T>
            </View>
            <Chevron />
          </Row>
        ))}
      </ListCard>
    </View>
  );
}

// ---------- Staff ----------

function StaffTab({ id, g, top }: { id: string; g: GroupResponse; top: React.ReactNode }) {
  const t = useTheme();
  const [month, setMonth] = useState<string | null>(null);
  const q = useApi<SalaryOverview>(`/api/v1/groups/${id}/salary${month ? `?month=${month}` : ""}`);
  const d = q.data;
  const m = (n: number) => formatMoney(n, g.group.currency);
  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={130}>
      {top}
      {!d ? (
        q.error ? <Retry error={q.error} onRetry={q.reload} /> : <StaffBones />
      ) : (
        <>
          <MonthNav month={d.month} thisMonth={d.thisMonth} onChange={setMonth} />
          <Card pad={20}>
            <T size={15} color={t.slate600}>
              Still to hand over
            </T>
            <T size={42} weight="600" num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
              {m(d.totals.left)}
            </T>
            <View style={{ marginTop: 20, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 8 }}>
              {([["Earned this month", d.totals.earned ?? d.totals.salary], ["Advances taken", d.totals.advance], ["Already paid", d.totals.paid]] as const).map(([k, v]) => (
                <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <T size={15} color={t.slate600}>
                    {k}
                  </T>
                  <T size={15} weight="600" num ls={0}>
                    {m(v)}
                  </T>
                </View>
              ))}
            </View>
          </Card>
          <ListCard style={{ marginTop: 20 }}>
            {d.people.map((p) => (
              <Row key={p.memberId} onPress={() => router.push(`/groups/${id}/salary/${p.memberId}?month=${d.month}`)}>
                <Avatar name={p.name} id={p.memberId} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={16} weight="500" numberOfLines={1}>
                    {p.name}
                    {p.memberId === g.me.memberId ? <T size={16} color={t.slate400}> (you)</T> : null}
                    {!p.active ? <T size={16} color={t.slate400}> (left)</T> : null}
                  </T>
                  <T size={13} color={t.slate500} numberOfLines={1}>
                    {staffLine(p, roleLabel(p.role ?? "member"), d.currency)}
                  </T>
                  {p.shared ? (
                    <T size={13} weight="500" color={p.shared < 0 ? t.debit700 : t.credit700} numberOfLines={1}>
                      {sharedWords(p.shared, d.currency)}
                    </T>
                  ) : null}
                </View>
                {p.left !== 0 ? (
                  <View style={{ alignItems: "flex-end" }}>
                    <T size={15} weight="600" color={p.left > 0 ? t.ink : t.debit700} num ls={0}>
                      {m(Math.abs(p.left))}
                    </T>
                    <T size={12} color={t.slate500}>
                      {p.left > 0 ? "to pay" : "taken ahead"}
                    </T>
                  </View>
                ) : p.salary || p.percent != null ? (
                  <T size={13} weight="600" color={t.credit700}>
                    {p.paid ? "✓ Paid" : "Nothing to pay"}
                  </T>
                ) : null}
                <Chevron />
              </Row>
            ))}
          </ListCard>
        </>
      )}
    </Screen>
  );
}

// ---------- Repeating ----------

const nextDay = dateFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function RepeatingTab({ id, g, top }: { id: string; g: GroupResponse; top: React.ReactNode }) {
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  const q = useApi<RecurringResponse>(`/api/v1/groups/${id}/recurring`);
  const bills = q.data?.bills;
  const on = bills?.filter((b) => b.active).length ?? 0;
  const cur = g.group.currency;
  const name = (mid: string) => (mid === g.me.memberId ? "you" : g.members.find((m) => m.id === mid)?.name ?? "someone");
  const ask = (action: string, b: { id: string }, message: string, confirmLabel: string, tone?: "normal") => confirm({ message, confirmLabel, tone, run: () => act(action, { args: [id, b.id] }) });
  const Small = ({ label, color, onPress }: { label: string; color: string; onPress: () => void }) => (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={4} style={({ pressed }) => ({ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pressed ? t.slate100 : "transparent" })}>
      <T size={14} weight="600" color={color}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={130}>
      {top}
      {!bills ? (
        q.error ? <Retry error={q.error} onRetry={q.reload} /> : <RepeatingBones />
      ) : bills.length === 0 ? (
        <EmptyState icon="🔁" title="Nothing repeats yet">
          Add rent, internet or cleaning once. Paynest writes it in the ledger on its day, every day, week or month.
        </EmptyState>
      ) : (
        <>
          <T size={15} color={t.slate600} style={{ marginBottom: 16 }}>
            About{" "}
            <T size={15} weight="700" num ls={0}>
              {formatMoney(monthlyCost(bills), cur)}
            </T>
            {` a month for ${on} ${on === 1 ? "expense" : "expenses"}, written in the ledger by ${on === 1 ? "itself" : "themselves"}.`}
          </T>
          <ListCard>
            {bills.map((b) => (
              <View key={b.id} style={{ opacity: b.active ? 1 : 0.7 }}>
                <Row onPress={() => router.push(`/groups/${id}/bill/${b.id}`)} style={{ paddingBottom: 2 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
                    <T size={22} lh={1.2}>
                      {categoryOf(b.category).icon}
                    </T>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T size={16} weight="500" numberOfLines={1}>
                      {b.description}
                    </T>
                    <T size={13} color={t.slate500}>
                      {describeSchedule(b.frequency, b.dayOfMonth, new Date(b.nextDate))}
                    </T>
                    {!!b.staff?.length && (
                      <T size={13} color={t.slate500}>
                        {b.staffPercent}% covered by {b.staff.map((s) => name(s.memberId)).join(", ")}
                      </T>
                    )}
                  </View>
                  <T size={16} weight="600" num ls={0}>
                    {formatMoney(b.amount, cur)}
                  </T>
                </Row>
                <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 72, paddingRight: 6, paddingBottom: 6 }}>
                  <T size={14} weight="500" color={b.active ? t.credit800 : t.slate500} style={{ flex: 1 }}>
                    {b.active ? `Next: ${nextDay(b.nextDate)}` : "Paused"}
                  </T>
                  {b.active ? (
                    <Small label="Pause" color={t.slate600} onPress={() => ask("pauseRecurringBill", b, `Pause "${b.description}"? It won't be added until you resume it.`, "Pause", "normal")} />
                  ) : (
                    <Small label="Resume" color={t.credit700} onPress={() => ask("resumeRecurringBill", b, `Resume "${b.description}"? Dates missed while it was paused are not added.`, "Resume", "normal")} />
                  )}
                  <Small label="Stop" color={t.debit700} onPress={() => ask("stopRecurringBill", b, `Stop "${b.description}" for good? Expenses already added stay.`, "Stop")} />
                </View>
              </View>
            ))}
          </ListCard>
        </>
      )}
    </Screen>
  );
}
