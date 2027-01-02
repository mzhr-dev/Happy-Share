import { Redirect, router, useLocalSearchParams } from "expo-router";
import { takeInvite } from "@/lib/nav";
import { useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatMoney } from "@shared/money";
import { loanStatus } from "@shared/loans";
import { Segmented } from "@/components/form";
import { MenuButton, MenuDrawer } from "@/components/menu";
import { GettingStarted, WelcomeTour } from "@/components/welcome-tour";
import { HomeSkeleton, LoansBones } from "@/components/skeletons";
import { Avatar, Balance, BottomAction, Button, Card, Chevron, EmptyState, FormError, GroupTile, HAIR, IconButton, ListCard, Logo, OfflineBar, Row, SectionTitle, T } from "@/components/ui";
import { useAct, useApi, usePrefetch, type GroupsResponse, type LoansResponse, type MeResponse, type StartInfo } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { phoneCurrency } from "@/lib/locale";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Tab = "groups" | "loans";

/** The two home screens (Groups and Loans), side by side: swipe or tap the switch. */
export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { ready, signedIn } = useSession();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === "loans" ? "loans" : "groups");
  const pager = useRef<ScrollViewInstance>(null);
  const [menu, setMenu] = useState(false);
  const me = useApi<MeResponse>("/api/v1/me");
  const groups = useApi<GroupsResponse>("/api/v1/groups");
  const loans = useApi<LoansResponse>("/api/v1/loans");
  usePrefetch((groups.data?.groups ?? []).slice(0, 4).map((g) => `/api/v1/groups/${g.id}?show=30`));
  const act = useAct();
  // The welcome tour: by itself once after signing up, or again from "How Paynest works".
  const [tour, setTour] = useState(false);
  const tourSeen = useRef(false);
  useEffect(() => {
    if (me.data?.start?.tour && !tourSeen.current) {
      tourSeen.current = true;
      setTour(true);
    }
  }, [me.data?.start?.tour]);
  const closeTour = () => {
    setTour(false);
    if (me.data?.start?.tour) void act("finishTour").then(() => me.reload());
  };
  const addSample = async () => {
    const r = await act("addSampleGroups", { form: { currency: phoneCurrency() } });
    if (r.ok) (groups.reload(), me.reload());
  };

  useEffect(() => {
    if (params.tab === "loans" || params.tab === "groups") {
      setTab(params.tab);
      pager.current?.scrollTo({ x: params.tab === "loans" ? width : 0, animated: false });
    }
  }, [params.tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opened an invite before signing in: carry on with it now.
  useEffect(() => {
    if (!signedIn) return;
    const code = takeInvite();
    if (code) router.push(`/join/${code}`);
  }, [signedIn]);

  if (ready && !signedIn) return <Redirect href="/" />;
  if (!groups.data && !groups.error) return <HomeSkeleton tab={tab} wide={width >= 400} />;

  const name = me.data?.user.name ?? "";
  const show = (next: Tab) => {
    setTab(next);
    pager.current?.scrollTo({ x: next === "loans" ? width : 0, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <View style={{ paddingTop: insets.top, backgroundColor: t.sheet, borderBottomWidth: HAIR, borderBottomColor: t.rule, zIndex: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Logo word={width >= 400} />
          <View style={{ flex: 1, maxWidth: 168, minWidth: 140 }}>
            <Segmented
              size="sm"
              value={tab}
              onChange={show}
              options={[
                { value: "groups", label: "Groups" },
                { value: "loans", label: "Loans" },
              ]}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <IconButton name="bell" label="Notifications" badge={me.data?.unread} onPress={() => router.push("/notifications")} />
            <MenuButton open={menu} onPress={() => setMenu(true)} />
          </View>
        </View>
        <OfflineBar />
      </View>
      <MenuDrawer open={menu} onClose={() => setMenu(false)} name={name} email={me.data?.user.email ?? ""} unread={me.data?.unread} />

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: tab === "loans" ? width : 0, y: 0 }}
        onMomentumScrollEnd={(e) => {
          const next: Tab = e.nativeEvent.contentOffset.x > width / 2 ? "loans" : "groups";
          if (next !== tab) {
            tap();
            setTab(next);
          }
        }}
        scrollEventThrottle={16}
      >
        <View style={{ width }}>
          <GroupsPage
            name={name}
            data={groups.data}
            error={groups.error}
            refreshing={groups.refreshing}
            refresh={() => (groups.refresh(), me.refresh())}
            start={me.data?.start}
            onHideStart={() => void act("hideStart").then(() => me.reload())}
            onTour={() => setTour(true)}
          />
        </View>
        <View style={{ width }}>
          <LoansPage data={loans.data} error={loans.error} refreshing={loans.refreshing} refresh={() => (loans.refresh(), me.refresh())} />
        </View>
      </ScrollView>

      <WelcomeTour open={tour} onClose={closeTour} onSample={addSample} />
      <BottomAction label={tab === "groups" ? "New group" : "Add person"} onPress={() => router.push(tab === "groups" ? "/groups/new" : "/loans/new")} />
    </View>
  );
}

function Body({ children, refreshing, refresh }: { children: React.ReactNode; refreshing: boolean; refresh: () => void }) {
  const t = useTheme();
  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 32, paddingBottom: 140, width: "100%", maxWidth: 1024, alignSelf: "center" }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[t.credit700]} tintColor={t.credit700} progressBackgroundColor={t.sheet} />}
    >
      {children}
    </ScrollView>
  );
}

/** "You get back / You owe" pair of cards, one row per currency. */
function Totals({ totals, labels }: { totals: { currency: string; owed: number; owe: number }[]; labels: [string, string] }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 24, gap: 12 }}>
      {totals.map((s) => (
        <View key={s.currency} style={{ flexDirection: "row", gap: 12 }}>
          {[
            { label: labels[0], value: s.owed, color: s.owed ? t.credit700 : t.slate400 },
            { label: labels[1], value: s.owe, color: s.owe ? t.debit700 : t.slate400 },
          ].map((x) => (
            <Card key={x.label} style={{ flex: 1, minWidth: 0, paddingHorizontal: 16, paddingVertical: 16 }}>
              <T size={14} color={t.slate500}>
                {x.label}
                {totals.length > 1 ? ` (${s.currency})` : ""}
              </T>
              <T size={26} weight="600" color={x.color} num adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4 }}>
                {formatMoney(x.value, s.currency)}
              </T>
            </Card>
          ))}
        </View>
      ))}
    </View>
  );
}

function GroupsPage({
  name,
  data,
  error,
  refreshing,
  refresh,
  start,
  onHideStart,
  onTour,
}: {
  name: string;
  data: GroupsResponse | null;
  error: string | null;
  refreshing: boolean;
  refresh: () => void;
  start?: StartInfo;
  onHideStart: () => void;
  onTour: () => void;
}) {
  const t = useTheme();
  const act = useAct();
  const [busy, setBusy] = useState(false);
  const [sampleError, setSampleError] = useState("");
  const groups = data?.groups ?? [];
  return (
    <Body refreshing={refreshing} refresh={refresh}>
      <T size={30} weight="600" lh={1.25}>
        {name ? `Hi, ${name.split(" ")[0]}` : "Hi"}
      </T>
      {error ? <FormError error={error} style={{ marginTop: 16 }} /> : null}
      {groups.length > 0 && <Totals totals={data?.totals ?? []} labels={["You get back", "You owe"]} />}
      {start?.steps && <GettingStarted start={start} onHide={onHideStart} />}

      <SectionTitle style={{ marginTop: 40 }}>Your groups</SectionTitle>
      {groups.length === 0 && !error ? (
        <>
          <EmptyState icon="👥" title="No groups yet">
            Make one for your flat, a trip or your team, then add the people who share costs.
          </EmptyState>
          <View style={{ marginTop: 16, alignSelf: "center", width: "100%", maxWidth: 320 }}>
            <T size={14} color={t.slate500} center style={{ marginBottom: 8 }}>
              Or look around first with made-up expenses:
            </T>
            <Button
              label="Add sample groups"
              busyLabel="Adding sample groups…"
              kind="secondary"
              busy={busy}
              onPress={async () => {
                setBusy(true);
                setSampleError("");
                const r = await act("addSampleGroups", { form: { currency: phoneCurrency() } });
                setBusy(false);
                if (!r.ok) setSampleError(r.error ?? "");
                else refresh();
              }}
            />
            <FormError error={sampleError} style={{ marginTop: 12 }} />
          </View>
        </>
      ) : (
        <View style={{ gap: 12 }}>
          {groups.map((g) => (
            <Card key={g.id} onPress={() => router.push(g.kind === "office" ? `/groups/${g.id}?kind=office` : `/groups/${g.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
              <GroupTile name={g.name} icon={g.icon} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={17} weight="600" numberOfLines={1}>
                  {g.name}
                </T>
                <T size={14} color={t.slate500}>
                  {g.people} {g.people === 1 ? "person" : "people"}
                </T>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                {g.kind === "office" && !g.balance ? <T size={14} color={t.slate500}>Office</T> : <>
                <T size={12} color={t.slate500}>
                  {g.balance > 0 ? "you get back" : g.balance < 0 ? "you owe" : "settled"}
                </T>
                <Balance amount={g.balance} currency={g.currency} /></>}
              </View>
            </Card>
          ))}
        </View>
      )}
      <View style={{ marginTop: 48, flexDirection: "row", alignSelf: "center", alignItems: "center" }}>
        <Pressable onPress={() => router.push("/account")} style={{ padding: 8 }}>
          <T size={14} color={t.slate500}>
            Your account
          </T>
        </Pressable>
        <T size={14} color={t.slate300}>
          ·
        </T>
        <Pressable onPress={onTour} style={{ padding: 8 }}>
          <T size={14} color={t.slate500}>
            How Paynest works
          </T>
        </Pressable>
      </View>
    </Body>
  );
}

function LoansPage({ data, error, refreshing, refresh }: { data: LoansResponse | null; error: string | null; refreshing: boolean; refresh: () => void }) {
  const t = useTheme();
  const people = data?.people ?? [];
  return (
    <Body refreshing={refreshing} refresh={refresh}>
      <T size={30} weight="600" lh={1.25}>
        Loans
      </T>
      <T size={15} color={t.slate600} style={{ marginTop: 4, maxWidth: 448 }}>
        Money you lent to someone or borrowed from them, kept apart from your groups. Only you can see this.
      </T>
      {error ? <FormError error={error} style={{ marginTop: 16 }} /> : null}
      {people.length > 0 && <Totals totals={data?.totals ?? []} labels={["You'll get", "You'll give"]} />}

      {(data || error) && <SectionTitle style={{ marginTop: 40 }}>People</SectionTitle>}
      {!data && !error ? <LoansBones /> : people.length === 0 ? (
        <EmptyState icon="🤝" title="No loans yet">
          Lent a friend some cash, or borrowed from family? Add the person and the amount, and Paynest keeps the running total.
        </EmptyState>
      ) : (
        <ListCard>
          {people.map((p) => (
            <Row key={p.id} onPress={() => router.push(`/loans/${p.id}`)}>
              <Avatar name={p.name} id={p.id} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={16} weight="500" numberOfLines={1}>
                  {p.name}
                </T>
                <T size={13} color={t.slate500}>
                  {p.balance > 0 ? "owes you" : p.balance < 0 ? "you owe" : loanStatus(0, p.name)}
                </T>
              </View>
              <Balance amount={p.balance} currency={p.currency} />
              <Chevron />
            </Row>
          ))}
        </ListCard>
      )}
    </Body>
  );
}
