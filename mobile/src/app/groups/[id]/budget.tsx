import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { budgetTone, TOTAL, type BudgetPage } from "@shared/budget";
import { CATEGORIES } from "@shared/categories";
import { CURRENCIES, formatMoney, toMajorString } from "@shared/money";
import { Field, Hint, Label } from "@/components/form";
import { BudgetBar } from "@/components/kind-card";
import { MonthNav } from "@/components/month-nav";
import { BudgetSkeleton } from "@/components/skeletons";
import { Button, Card, EmptyState, FormError, LoadError, Page, PageHeader, Screen, SectionTitle, T } from "@/components/ui";
import { useAct, useApi } from "@/lib/api";
import { success } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

/** A month of the home: what was spent against the budget, in total and per category. */
export default function Budget() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const [month, setMonth] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const q = useApi<BudgetPage>(`/api/v1/groups/${id}/budget${month ? `?month=${month}` : ""}`);
  const d = q.data;
  if (!d) return q.error ? <LoadError error={q.error} onRetry={q.reload} title="Home budget" /> : <BudgetSkeleton />;
  const m = (n: number) => formatMoney(n, d.currency);
  const { spent, limit } = d.total;
  const left = limit === null ? null : limit - spent;
  return (
    <Page>
      <PageHeader title={d.ownOnly ? "My spending" : "Home budget"} subtitle={d.groupName} fallback={`/groups/${id}`} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
          <MonthNav month={d.month} thisMonth={d.thisMonth} onChange={setMonth} />
          <View style={{ borderRadius: 24, padding: 24, backgroundColor: t.cover }}>
            <T size={14} color="rgba(255,255,255,0.85)">
              {left === null ? (d.ownOnly ? "Your part this month" : "Spent this month") : left < 0 ? "Over budget by" : "Left to spend"}
            </T>
            <T size={40} weight="700" color="#fff" num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
              {m(left === null ? spent : Math.abs(left))}
            </T>
            {limit !== null && (
              <View style={{ marginTop: 16, gap: 8 }}>
                <BudgetBar spent={spent} limit={limit} track="rgba(255,255,255,0.25)" fill="#fff" />
                <T size={14} color="rgba(255,255,255,0.9)">
                  {m(spent)} spent of {m(limit)}
                </T>
              </View>
            )}
          </View>

          <View style={{ marginTop: 24, gap: 24 }}>
            {d.lines.length === 0 ? (
              <EmptyState icon="🏠" title="Nothing spent this month">
                {d.canEdit && limit === null ? "Set a budget below, then add what the home spends." : "Expenses added to the group show up here."}
              </EmptyState>
            ) : (
              <View>
                <SectionTitle style={{ marginBottom: 8 }}>By category</SectionTitle>
                <Card style={{ padding: 20, gap: 16 }}>
                  {d.lines.map((l) => (
                    <View key={l.key}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                        <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                          {l.icon} {l.label}
                        </T>
                        <T size={15} weight="600" num ls={0}>
                          {m(l.spent)}
                          {l.limit !== null ? <T size={15} color={t.slate500}>{` of ${m(l.limit)}`}</T> : null}
                        </T>
                      </View>
                      {l.limit !== null && (
                        <View style={{ marginTop: 6 }}>
                          <BudgetBar spent={l.spent} limit={l.limit} />
                          {budgetTone(l.spent, l.limit) === "over" && (
                            <T size={13} weight="500" color={t.debit700} style={{ marginTop: 4 }}>
                              {m(l.spent - l.limit)} over
                            </T>
                          )}
                        </View>
                      )}
                    </View>
                  ))}
                </Card>
              </View>
            )}
            {d.canEdit &&
              (editing || limit === null ? (
                <BudgetForm id={id} d={d} onDone={() => setEditing(false)} />
              ) : (
                <Button label="Change the budget" icon="edit" kind="secondary" onPress={() => setEditing(true)} />
              ))}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}

function BudgetForm({ id, d, onDone }: { id: string; d: BudgetPage; onDone: () => void }) {
  const t = useTheme();
  const act = useAct();
  const [values, setValues] = useState<Record<string, string>>(() => ({
    ...(d.totalSet !== null ? { [TOTAL]: toMajorString(d.totalSet) } : null),
    ...Object.fromEntries(d.lines.filter((l) => l.limit !== null).map((l) => [l.key, toMajorString(l.limit!)])),
  }));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setValues((old) => ({ ...old, [k]: v }));
  return (
    <Card style={{ padding: 20, gap: 16 }}>
      <T size={17} weight="600">
        Monthly budget
      </T>
      <View>
        <Label>Whole month ({CURRENCIES[d.currency]?.symbol ?? d.currency})</Label>
        <Field value={values[TOTAL] ?? ""} onChangeText={set(TOTAL)} keyboardType="decimal-pad" placeholder="No limit" />
        <Hint>Leave empty to use what the categories below add up to.</Hint>
      </View>
      <View style={{ gap: 8 }}>
        {Object.entries(CATEGORIES).map(([k, c]) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <T size={15} numberOfLines={1} style={{ flex: 1 }}>
              {c.icon} {c.label}
            </T>
            <View style={{ width: 128 }}>
              <Field value={values[k] ?? ""} onChangeText={set(k)} keyboardType="decimal-pad" placeholder="No limit" accessibilityLabel={`Budget for ${c.label}`} style={{ textAlign: "right" }} />
            </View>
          </View>
        ))}
      </View>
      <FormError error={error} />
      <Button
        label={busy ? "Saving…" : "Save budget"}
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setBusy(true);
          const r = await act("saveBudget", { args: [id], form: values });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          success();
          onDone();
        }}
      />
      {d.total.limit !== null && <Button label="Cancel" kind="secondary" onPress={onDone} />}
      <T size={12} color={t.slate500}>
        The group&apos;s chat says so when a limit is passed.
      </T>
    </Card>
  );
}
