import { Redirect, router } from "expo-router";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Balance, Card, ErrorNote, GroupTile, Loading, Logo } from "@/components/ui";
import { useApi, type GroupsResponse, type MeResponse } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

export default function Groups() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, signedIn, photo, signOut } = useSession();
  const me = useApi<MeResponse>("/api/v1/me");
  const list = useApi<GroupsResponse>("/api/v1/groups");
  if (ready && !signedIn) return <Redirect href="/" />;
  if (!list.data && !list.error) return <Loading />;

  const name = me.data?.user.name ?? "";
  const totals = list.data?.totals ?? [];
  const groups = list.data?.groups ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: t.paper }}>
      <View style={{ paddingTop: insets.top + 10, paddingBottom: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: t.sheet, borderBottomColor: t.rule, borderBottomWidth: 1 }}>
        <Logo size={22} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your account"
          hitSlop={8}
          onPress={() =>
            Alert.alert(name || "Your account", me.data?.user.email, [
              { text: "Cancel", style: "cancel" },
              { text: "Sign out", style: "destructive", onPress: () => signOut() },
            ])
          }
        >
          <Avatar name={name || "?"} photo={photo} size={38} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => (list.refresh(), me.refresh())} colors={[t.green]} tintColor={t.green} />}
      >
        <Text style={{ marginTop: 10, marginBottom: 18, fontSize: 32, fontWeight: "700", color: t.ink, letterSpacing: -0.8 }}>
          {name ? `Hi, ${name.split(" ")[0]}` : "Hi"}
        </Text>
        {list.error ? <ErrorNote text={list.error} /> : null}

        {totals.map((s) => (
          <View key={s.currency} style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
            {[
              { label: "You get back", value: s.owed, color: s.owed ? t.green : t.faint },
              { label: "You owe", value: s.owe, color: s.owe ? t.red : t.faint },
            ].map((x) => (
              <Card key={x.label} style={{ flex: 1, padding: 16 }}>
                <Text style={{ fontSize: 14, color: t.soft }}>
                  {x.label}
                  {totals.length > 1 ? ` (${s.currency})` : ""}
                </Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4, fontSize: 26, fontWeight: "700", color: x.color, letterSpacing: -0.6 }}>
                  {formatMoney(x.value, s.currency)}
                </Text>
              </Card>
            ))}
          </View>
        ))}

        <Text style={{ marginTop: 22, marginBottom: 12, fontSize: 18, fontWeight: "700", color: t.ink }}>Your groups</Text>
        {groups.length === 0 && !list.error ? (
          <Card style={{ padding: 28, alignItems: "center" }}>
            <Text style={{ fontSize: 32 }}>👥</Text>
            <Text style={{ marginTop: 8, fontSize: 16, fontWeight: "700", color: t.ink }}>No groups yet</Text>
            <Text style={{ marginTop: 4, textAlign: "center", color: t.soft }}>Make a group on the Paynest website for now. It shows up here straight away.</Text>
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {groups.map((g) => (
              <Card key={g.id} onPress={() => router.push(`/groups/${g.id}`)} style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
                <GroupTile name={g.name} icon={g.icon} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "700", color: t.ink }}>{g.name}</Text>
                  <Text style={{ marginTop: 2, fontSize: 14, color: t.soft }}>
                    {g.people} {g.people === 1 ? "person" : "people"}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 12, color: t.soft }}>{g.balance > 0 ? "you get back" : g.balance < 0 ? "you owe" : "settled"}</Text>
                  <Balance amount={g.balance} currency={g.currency} />
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
