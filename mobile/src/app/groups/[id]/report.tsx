import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { formatMoney } from "@shared/money";
import { monthLabel, shiftMonth } from "@shared/report";
import { ReportSkeleton } from "@/components/skeletons";
import { Button, Card, EmptyState, HAIR, ListCard, LoadError, Page, PageHeader, Screen, SectionTitle, T } from "@/components/ui";
import { useApi, type GroupResponse, type ReportResponse } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { shortDate } from "@/lib/format";
import { useTheme } from "@/lib/theme";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle style={{ marginBottom: hint ? 4 : 8 }}>{title}</SectionTitle>
      {hint ? (
        <T size={12} color={t.slate500} style={{ marginBottom: 8 }}>
          {hint}
        </T>
      ) : null}
      {children}
    </View>
  );
}

/** Monthly report: what the group spent in one month, and on what. */
export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState<string | null>(null);
  const q = useApi<ReportResponse>(`/api/v1/groups/${id}/report${month ? `?month=${month}` : ""}`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  const [copied, setCopied] = useState(false);
  const d = q.data;
  if (!d) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ReportSkeleton />;
  const meId = g.data?.me.memberId;
  const cur = g.data?.group.currency ?? "USD";
  const m = (n: number) => formatMoney(n, cur);
  const name = (mid: string) => (mid === meId ? "You" : d.names[mid] ?? "Someone");
  const r = d.report;
  const maxCat = Math.max(1, ...r.categories.map((c) => c.amount));
  const NavBtn = ({ label, go }: { label: string; go: string }) => (
    <Pressable
      accessibilityLabel={label === "‹" ? "Previous month" : "Next month"}
      onPress={() => {
        tap();
        setMonth(go);
      }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: HAIR, borderColor: t.slate300, backgroundColor: pressed ? t.slate100 : t.sheet, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.95 : 1 }] })}
    >
      <T size={20} weight="600" lh={1.1}>
        {label}
      </T>
    </Pressable>
  );

  return (
    <Page>
      <PageHeader title="Monthly report" subtitle={g.data?.group.name} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={130}>
        <View style={{ marginBottom: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <NavBtn label="‹" go={shiftMonth(d.month, -1)} />
          <T size={18} weight="700">
            {monthLabel(d.month)}
          </T>
          {d.month < d.thisMonth ? <NavBtn label="›" go={shiftMonth(d.month, 1)} /> : <View style={{ width: 40 }} />}
        </View>

        <View style={{ borderRadius: 24, padding: 24, backgroundColor: t.cover, overflow: "hidden" }}>
          <T size={14} color="rgba(255,255,255,0.85)">
            {d.own ? "Your share this month" : "Spent this month"}
          </T>
          <T size={40} weight="700" color="#fff" num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
            {m(r.total)}
          </T>
          <T size={14} color="rgba(255,255,255,0.9)" style={{ marginTop: 4 }}>
            {r.count} {r.count === 1 ? "expense" : "expenses"}
          </T>
        </View>

        {r.count === 0 ? (
          <View style={{ marginTop: 20 }}>
            <EmptyState icon="📭" title="No expenses this month">
              Use the arrows to look at another month.
            </EmptyState>
          </View>
        ) : (
          <>
            <Section title="By category">
              <Card style={{ padding: 16, gap: 12 }}>
                {r.categories.map((c) => (
                  <View key={c.key}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <T size={15} style={{ flex: 1 }} numberOfLines={1}>
                        {c.icon} {c.label}
                      </T>
                      <T size={15} weight="700" num ls={0}>
                        {m(c.amount)} <T size={15} color={t.slate500}>{`${c.percent}%`}</T>
                      </T>
                    </View>
                    <View style={{ marginTop: 4, height: 8, borderRadius: 4, backgroundColor: t.slate100 }}>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.credit600, width: `${Math.max(2, (c.amount / maxCat) * 100)}%` }} />
                    </View>
                  </View>
                ))}
              </Card>
            </Section>

            <Section title={d.own ? "You" : "Each person"} hint={d.own ? "Share: your part of what was bought. Paid: what you paid from your own pocket." : "Share: their part of what was bought. Paid: what they paid from their own pocket."}>
              <Card style={{ overflow: "hidden" }}>
                <View style={{ flexDirection: "row", backgroundColor: t.paper, paddingVertical: 8 }}>
                  <T size={14} weight="600" color={t.slate600} style={{ flex: 1, paddingHorizontal: 16 }}>
                    Person
                  </T>
                  <T size={14} weight="600" color={t.slate600} style={{ width: 96, textAlign: "right", paddingHorizontal: 8 }}>
                    Share
                  </T>
                  <T size={14} weight="600" color={t.slate600} style={{ width: 104, textAlign: "right", paddingHorizontal: 16 }}>
                    Paid
                  </T>
                </View>
                {[...r.people]
                  .sort((a, b) => b.share - a.share)
                  .map((p) => (
                    <Pressable
                      key={p.memberId}
                      accessibilityRole="link"
                      accessibilityLabel={`${name(p.memberId)}'s statement`}
                      onPress={() => router.push(`/groups/${id}/statement/${p.memberId}?period=${r.month}`)}
                      style={({ pressed }) => ({ flexDirection: "row", paddingVertical: 10, borderTopWidth: HAIR, borderTopColor: t.rule, backgroundColor: pressed ? t.slate100 : "transparent" })}
                    >
                      <T size={15} numberOfLines={1} style={{ flex: 1, paddingHorizontal: 16, textDecorationLine: "underline", textDecorationColor: t.slate300 }}>
                        {name(p.memberId)}
                      </T>
                      <T size={15} num ls={0} style={{ width: 96, textAlign: "right", paddingHorizontal: 8 }}>
                        {m(p.share)}
                      </T>
                      <T size={15} num ls={0} color={t.slate600} style={{ width: 104, textAlign: "right", paddingHorizontal: 16 }}>
                        {m(p.paid)}
                      </T>
                    </Pressable>
                  ))}
              </Card>
            </Section>

            <Section title={d.own ? "Your biggest shares" : "Biggest expenses"}>
              <ListCard>
                {r.top.map((e, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
                    <T size={12} color={t.slate500} style={{ width: 48 }}>
                      {shortDate(e.date)}
                    </T>
                    <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                      {e.description}
                    </T>
                    <T size={15} weight="600" num ls={0}>
                      {m(e.amount)}
                    </T>
                  </View>
                ))}
              </ListCard>
            </Section>
          </>
        )}

        {r.settledCount > 0 && (
          <Section title="Money moved this month">
            <ListCard>
              <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 }}>
                <T size={15}>🤝 {d.own ? "Paid back to or by you" : "Paid back between people"} ({r.settledCount})</T>
                <T size={15} num ls={0}>
                  {m(r.settledTotal)}
                </T>
              </View>
            </ListCard>
          </Section>
        )}

        <Section title="To settle up now" hint="Based on all expenses and payments so far, not just this month.">
          {d.transfers.length === 0 ? (
            <EmptyState icon="✅" title={d.own ? "You're settled up" : "Everyone is settled up"} />
          ) : (
            <ListCard>
              {d.transfers.map((x, i) => (
                <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 }}>
                  <T size={15}>
                    <T size={15} weight="700">
                      {name(x.from)}
                    </T>
                    <T size={15} color={t.slate400}>
                      {" → "}
                    </T>
                    <T size={15} weight="700">
                      {name(x.to)}
                    </T>
                  </T>
                  <T size={15} weight="600" color={t.credit700} num ls={0}>
                    {m(x.amount)}
                  </T>
                </View>
              ))}
            </ListCard>
          )}
        </Section>
      </Screen>

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="rfade" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor={t.paper} stopOpacity={1} />
              <Stop offset="0.5" stopColor={t.paper} stopOpacity={1} />
              <Stop offset="1" stopColor={t.paper} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#rfade)" />
        </Svg>
        <View style={{ flexDirection: "row", gap: 12, paddingTop: 32, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom + 8), width: "100%", maxWidth: 672, alignSelf: "center" }}>
          <View style={{ flex: 3 }}>
            <Button label="Share on WhatsApp" shadow onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(d.text)}`)} />
          </View>
          <View style={{ flex: 2 }}>
            <Button
              label={copied ? "Copied ✓" : "Copy text"}
              kind="secondary"
              onPress={async () => {
                await Clipboard.setStringAsync(d.text);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            />
          </View>
        </View>
      </View>
    </Page>
  );
}
