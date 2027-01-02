import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { dateFormat } from "@shared/dates";
import { categoryOf } from "@shared/categories";
import { formatMoney } from "@shared/money";
import { describeSchedule } from "@shared/schedule";
import { useConfirm } from "@/components/sheet";
import { RecurringSkeleton } from "@/components/skeletons";
import { Button, Card, EmptyState, HAIR, LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useAct, useApi, type GroupResponse, type RecurringResponse } from "@/lib/api";
import { useTheme } from "@/lib/theme";

const fmt = dateFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Repeating bills: pause, resume or stop them. */
export default function Recurring() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  const q = useApi<RecurringResponse>(`/api/v1/groups/${id}/recurring`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  if (!q.data || !g.data) return q.error || g.error ? <LoadError error={(q.error || g.error)!} onRetry={() => (q.reload(), g.reload())} /> : <RecurringSkeleton />;
  if (g.data.group.kind === "office") return <Redirect href={`/groups/${id}?tab=repeating`} />;
  const meId = g.data.me.memberId;
  const names = new Map(g.data.members.map((m) => [m.id, m.id === meId ? "You" : m.name]));
  const name = (mid: string) => names.get(mid) ?? "Someone";
  const cur = g.data.group.currency;
  const bills = q.data.bills;
  return (
    <Page>
      <PageHeader title="Repeating bills" subtitle={g.data.group.name} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <T size={14} color={t.slate600} style={{ marginBottom: 16 }}>
          Bills like rent, WiFi or a maid are added to the group automatically on their date, with the same people and split.
        </T>
        {bills.length === 0 ? (
          <EmptyState icon="🔁" title="No repeating bills yet">
            When you add an expense, choose <T size={14} weight="700" color={t.slate500}>Repeat → Every month</T> to make it repeat.
          </EmptyState>
        ) : (
          <View style={{ gap: 12 }}>
            {bills.map((b) => (
              <Card key={b.id} pad={16} style={{ opacity: b.active ? 1 : 0.75 }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <T size={24} lh={1.25}>
                    {categoryOf(b.category).icon}
                  </T>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <T size={16} weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {b.description}
                      </T>
                      {!b.active && (
                        <View style={{ borderRadius: 999, backgroundColor: t.slate200, paddingHorizontal: 8, paddingVertical: 1 }}>
                          <T size={11} weight="600" color={t.slate600} ls={0}>
                            Paused
                          </T>
                        </View>
                      )}
                    </View>
                    <T size={14} color={t.slate600}>
                      {describeSchedule(b.frequency, b.dayOfMonth, new Date(b.nextDate))}
                    </T>
                    <T size={12} color={t.slate500} style={{ marginTop: 4 }}>
                      {b.payers.length === 1 ? `${name(b.payers[0])} pays` : `${b.payers.length} people pay`}, split between {b.splits.map(name).join(", ")}
                    </T>
                    {b.active && (
                      <T size={12} weight="500" color={t.credit800} style={{ marginTop: 4 }}>
                        Next: {fmt(b.nextDate)}
                      </T>
                    )}
                  </View>
                  <T size={16} weight="600" num ls={0}>
                    {formatMoney(b.amount, cur)}
                  </T>
                </View>
                <View style={{ marginTop: 12, flexDirection: "row", gap: 8, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 12 }}>
                  {b.active ? (
                    <Button label="Pause" kind="secondary" size="sm" full={false} onPress={() => confirm({ message: `Pause "${b.description}"? It won't be added until you resume it.`, confirmLabel: "Pause", tone: "normal", run: () => act("pauseRecurringBill", { args: [id, b.id] }).then((r) => (r.ok && q.reload(), r)) })} />
                  ) : (
                    <Button label="Resume" kind="secondary" size="sm" full={false} onPress={() => confirm({ message: `Resume "${b.description}"? Dates missed while it was paused are not added.`, confirmLabel: "Resume", tone: "normal", run: () => act("resumeRecurringBill", { args: [id, b.id] }).then((r) => (r.ok && q.reload(), r)) })} />
                  )}
                  <Pressable
                    onPress={() => confirm({ message: `Stop "${b.description}" for good? Expenses already added stay.`, confirmLabel: "Stop", run: () => act("stopRecurringBill", { args: [id, b.id] }).then((r) => (r.ok && q.reload(), r)) })}
                    style={({ pressed }) => ({ borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, justifyContent: "center", backgroundColor: pressed ? t.debit50 : "transparent" })}
                  >
                    <T size={14} weight="500" color={t.debit700}>
                      Stop
                    </T>
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        )}
        <T size={12} color={t.slate500} center style={{ marginTop: 24 }}>
          To change the amount or people, stop the bill and{" "}
          <T size={12} weight="600" color={t.credit700} onPress={() => router.push(`/groups/${id}/expense`)}>
            add a new repeating expense
          </T>
          .
        </T>
      </Screen>
    </Page>
  );
}
