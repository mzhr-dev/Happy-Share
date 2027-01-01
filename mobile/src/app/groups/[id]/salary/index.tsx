import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { formatMoney } from "@shared/money";
import type { SalaryOverview } from "@shared/salary";
import { MonthNav } from "@/components/month-nav";
import { SalariesSkeleton } from "@/components/skeletons";
import { Avatar, Chevron, EmptyState, ListCard, LoadError, Page, PageHeader, Row, Screen, T } from "@/components/ui";
import { useApi, type GroupResponse } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

/** Everyone's salary for one month. Admins and managers only. */
export default function Salaries() {
  const { id, month: asked } = useLocalSearchParams<{ id: string; month?: string }>();
  const t = useTheme();
  const [month, setMonth] = useState<string | null>(asked ?? null);
  const q = useApi<SalaryOverview>(`/api/v1/groups/${id}/salary${month ? `?month=${month}` : ""}`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  const d = q.data;
  if (!d) return q.error ? <LoadError error={q.error} onRetry={q.reload} title="Salaries" /> : <SalariesSkeleton />;
  const m = (n: number) => formatMoney(n, d.currency);
  const meId = g.data?.me.memberId;
  return (
    <Page>
      <PageHeader title="Salaries" subtitle={d.groupName} fallback={`/groups/${id}`} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <MonthNav month={d.month} thisMonth={d.thisMonth} onChange={setMonth} />
        <View style={{ borderRadius: 24, padding: 24, backgroundColor: t.cover }}>
          <T size={14} color="rgba(255,255,255,0.85)">
            Left to pay
          </T>
          <T size={40} weight="700" color="#fff" num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
            {m(d.totals.left)}
          </T>
          <View style={{ marginTop: 16, flexDirection: "row", gap: 12 }}>
            {([["Salaries", d.totals.salary], ["Advances", d.totals.advance], ["Paid", d.totals.paid]] as const).map(([k, v]) => (
              <View key={k} style={{ flex: 1 }}>
                <T size={14} color="rgba(255,255,255,0.85)">
                  {k}
                </T>
                <T size={14} weight="700" color="#fff" num ls={0} numberOfLines={1} adjustsFontSizeToFit>
                  {m(v)}
                </T>
              </View>
            ))}
          </View>
        </View>
        <T size={14} color={t.slate500} style={{ marginTop: 24, marginBottom: 8 }}>
          Tap a person to set their salary, pay them or add an advance. Everyone else sees only their own.
        </T>
        {d.people.length === 0 ? (
          <EmptyState icon="💼" title="No staff yet">
            Add people in Settings & people first.
          </EmptyState>
        ) : (
          <ListCard>
            {d.people.map((p) => (
              <Row key={p.memberId} onPress={() => (tap(), router.push(`/groups/${id}/salary/${p.memberId}?month=${d.month}` as never))}>
                <Avatar name={p.name} id={p.memberId} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={16} weight="500" numberOfLines={1}>
                    {p.name}
                    {p.memberId === meId ? <T size={16} color={t.slate400}> (you)</T> : null}
                    {!p.active ? <T size={16} color={t.slate400}> (left)</T> : null}
                  </T>
                  <T size={13} color={t.slate500} numberOfLines={1}>
                    {p.salary === null ? "No salary set" : `${m(p.salary)} a month`}
                    {p.advance ? `, ${m(p.advance)} advance` : ""}
                  </T>
                </View>
                {p.salary === null && !p.left ? (
                  <T size={14} weight="600" color={t.credit700}>
                    Set
                  </T>
                ) : p.left === 0 ? (
                  <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: t.credit50 }}>
                    <T size={12} weight="600" color={t.credit800} ls={0}>
                      ✓ Paid
                    </T>
                  </View>
                ) : (
                  <View style={{ alignItems: "flex-end" }}>
                    <T size={11} color={t.slate500}>
                      {p.left > 0 ? "to pay" : "taken ahead"}
                    </T>
                    <T size={14} weight="600" color={p.left > 0 ? t.ink : t.debit700} num ls={0}>
                      {m(Math.abs(p.left))}
                    </T>
                  </View>
                )}
                <Chevron />
              </Row>
            ))}
          </ListCard>
        )}
      </Screen>
    </Page>
  );
}
