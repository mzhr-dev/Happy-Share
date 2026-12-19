import { useLocalSearchParams } from "expo-router";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Balance, Card, ErrorNote, Header, Loading } from "@/components/ui";
import { useApi, type GroupResponse } from "@/lib/api";
import { CATEGORY_ICONS, formatMoney, shortDate } from "@/lib/money";
import { useTheme } from "@/lib/theme";

export default function GroupScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, refreshing, refresh } = useApi<GroupResponse>(`/api/v1/groups/${id}`);
  if (!data && !error) return <Loading />;
  if (!data) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Group" />
        <View style={{ padding: 16 }}>
          <ErrorNote text={error ?? ""} />
        </View>
      </View>
    );
  }

  const cur = data.group.currency;
  const name = (mid: string) => (mid === data.me.memberId ? "You" : data.names[mid] ?? "Someone");
  const mine = data.me.balance;
  const activity = [
    ...data.expenses.map((e) => ({ kind: "expense" as const, date: e.date, e })),
    ...data.payments.map((p) => ({ kind: "payment" as const, date: p.date, p })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <Header title={data.group.icon ? `${data.group.icon} ${data.group.name}` : data.group.name} subtitle={`${data.people.length} ${data.people.length === 1 ? "person" : "people"}`} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 22 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[t.green]} tintColor={t.green} />}
      >
        {error ? <ErrorNote text={error} /> : null}

        <View style={{ borderRadius: 24, padding: 22, backgroundColor: mine > 0 ? t.green : mine < 0 ? t.red : t.ink }}>
          <Text style={{ color: "#ffffffcc", fontSize: 15 }}>{mine > 0 ? "You get back" : mine < 0 ? "You owe" : "You're all settled"}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4, color: "#fff", fontSize: 38, fontWeight: "700", letterSpacing: -1 }}>
            {formatMoney(Math.abs(mine), cur)}
          </Text>
          <Text style={{ marginTop: 10, color: "#ffffffcc", fontSize: 14 }}>
            {formatMoney(data.totalSpent, cur)} spent across {data.expenseCount} {data.expenseCount === 1 ? "expense" : "expenses"}
          </Text>
        </View>

        {data.transfers.length > 0 && (
          <Section title="Settle up">
            <Card>
              {data.transfers.map((tr, i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: t.rule }}>
                  <Text style={{ flex: 1, fontSize: 15, color: t.ink }}>
                    <Text style={{ fontWeight: "700" }}>{name(tr.from)}</Text> {tr.from === data.me.memberId ? "pay" : "pays"} <Text style={{ fontWeight: "700" }}>{tr.to === data.me.memberId ? "you" : name(tr.to)}</Text>
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: t.ink }}>{formatMoney(tr.amount, cur)}</Text>
                </View>
              ))}
            </Card>
          </Section>
        )}

        <Section title="People">
          <Card>
            {data.people.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: t.rule }}>
                <Avatar name={p.name} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: t.ink }}>
                    {p.name}
                    {p.isMe ? " (you)" : ""}
                  </Text>
                  <Text style={{ fontSize: 13, color: t.soft }}>{p.role === "admin" ? "Admin" : p.role === "manager" ? "Manager" : p.joined ? "Member" : "Not joined yet"}</Text>
                </View>
                <Balance amount={p.balance} currency={cur} />
              </View>
            ))}
          </Card>
        </Section>

        <Section title="Recent activity">
          {activity.length === 0 ? (
            <Card style={{ padding: 22, alignItems: "center" }}>
              <Text style={{ color: t.soft }}>No expenses yet.</Text>
            </Card>
          ) : (
            <Card>
              {activity.map((a, i) => (
                <View key={a.kind + (a.kind === "expense" ? a.e.id : a.p.id)} style={{ flexDirection: "row", alignItems: "center", padding: 14, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: t.rule }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: a.kind === "payment" ? t.greenTint : t.chip, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 19 }}>{a.kind === "payment" ? "💸" : CATEGORY_ICONS[a.e.category] ?? "🧾"}</Text>
                  </View>
                  {a.kind === "expense" ? (
                    <>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: t.ink }}>{a.e.description}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 13, color: t.soft }}>
                          {shortDate(a.e.date)} · {a.e.paidBy.map(name).join(", ")} paid {formatMoney(a.e.amount, cur)}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={{ fontSize: 12, color: t.soft }}>{a.e.iPaid - a.e.myShare > 0 ? "you lent" : a.e.myShare > 0 ? "you borrowed" : "not involved"}</Text>
                        {a.e.iPaid - a.e.myShare !== 0 ? <Balance amount={a.e.iPaid - a.e.myShare} currency={cur} signed={false} /> : null}
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: t.ink }}>
                          {name(a.p.from)} paid {name(a.p.to) === "You" ? "you" : name(a.p.to)}
                        </Text>
                        <Text numberOfLines={1} style={{ fontSize: 13, color: t.soft }}>
                          {shortDate(a.p.date)}
                          {a.p.note ? ` · ${a.p.note}` : ""}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 15, fontWeight: "700", color: t.ink }}>{formatMoney(a.p.amount, cur)}</Text>
                    </>
                  )}
                </View>
              ))}
            </Card>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View>
      <Text style={{ marginBottom: 10, paddingHorizontal: 4, fontSize: 14, fontWeight: "600", color: t.soft }}>{title}</Text>
      {children}
    </View>
  );
}
