import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { dateFormat } from "@shared/dates";
import { loanBalance, loanStatus } from "@shared/loans";
import { formatMoney } from "@shared/money";
import { Field, Label } from "@/components/form";
import { useConfirm } from "@/components/sheet";
import { SwipeRow } from "@/components/swipe-row";
import { LoanSkeleton } from "@/components/skeletons";
import { Avatar, Button, Card, FormError, HAIR, Icon, ListCard, LoadError, Page, PageHeader, Screen, SectionTitle, T } from "@/components/ui";
import { useAct, useApi, type LoanResponse } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

const thisYear = dateFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const otherYear = dateFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (iso: string) => {
  const d = new Date(iso);
  const same = d.getUTCFullYear() === new Date().getUTCFullYear();
  return (same ? thisYear : otherYear)(d);
};

/** One person's loans: the running balance, You gave / You got, and the history. */
export default function LoanPerson() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  const q = useApi<LoanResponse>(`/api/v1/loans/${id}`);
  const [editOpen, setEditOpen] = useState(false);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <LoanSkeleton />;
  const { person, entries } = q.data;
  const cur = person.currency;
  const balance = loanBalance(entries);
  const first = person.name.split(" ")[0];
  let after = balance;
  const rows = entries.map((e) => {
    const row = { ...e, after };
    after -= e.type === "gave" ? e.amount : -e.amount;
    return row;
  });
  const heroBg = balance > 0 ? t.credit50 : balance < 0 ? t.debit50 : t.slate100;
  const heroFg = balance > 0 ? t.credit700 : balance < 0 ? t.debit700 : t.slate400;

  return (
    <Page>
      <PageHeader title={person.name} subtitle="Loans" fallback="/home?tab=loans" />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={64}>
        <View style={{ gap: 24 }}>
          <View style={{ borderRadius: 24, paddingHorizontal: 20, paddingVertical: 24, alignItems: "center", backgroundColor: heroBg }}>
            <Avatar name={person.name} id={person.id} size="lg" />
            <T size={15} weight="500" color={t.slate600} style={{ marginTop: 12 }}>
              {loanStatus(balance, person.name)}
            </T>
            <T size={40} weight="600" color={heroFg} num lh={1.1} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
              {formatMoney(Math.abs(balance), cur)}
            </T>
            <View style={{ marginTop: 20, flexDirection: "row", gap: 8, width: "100%", maxWidth: 384 }}>
              {(
                [
                  ["gave", "↑ You gave", t.debit700, t.debit800, t.debit50],
                  ["got", "↓ You got", t.credit700, t.credit800, t.credit50],
                ] as const
              ).map(([type, label, border, fg, pressedBg]) => (
                <Pressable
                  key={type}
                  onPress={() => {
                    tap();
                    router.push(`/loans/${id}/add?type=${type}`);
                  }}
                  style={({ pressed }) => ({ flex: 1, borderRadius: 999, borderWidth: 2, borderColor: border, backgroundColor: pressed ? pressedBg : t.sheet, paddingVertical: 12, alignItems: "center", transform: [{ scale: pressed ? 0.97 : 1 }] })}
                >
                  <T size={16} weight="600" color={fg}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </View>
            {balance !== 0 && (
              <Pressable onPress={() => router.push(`/loans/${id}/reminder`)} style={{ marginTop: 4, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10 }}>
                <Icon name="mail" size={16} color={t.slate600} />
                <T size={14} weight="600" color={t.slate600} style={{ textDecorationLine: "underline", textDecorationColor: t.slate300 }}>
                  {balance > 0 ? "Send a reminder" : "Send a note"}
                </T>
              </Pressable>
            )}
          </View>

          <View>
            <SectionTitle style={{ marginBottom: 8 }}>History</SectionTitle>
            {rows.length === 0 ? (
              <Card style={{ paddingHorizontal: 16, paddingVertical: 24 }}>
                <T size={15} color={t.slate600} center>
                  Nothing yet. Tap “You gave” or “You got” to add the first amount.
                </T>
              </Card>
            ) : (
              <ListCard>
                {rows.map((e) => (
                  <SwipeRow key={e.id} message="Delete this amount? The total will change back." onDelete={() => act("deleteLoanEntry", { args: [id, e.id] }).then((r) => (r.ok && q.reload(), r))}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: t.sheet }}>
                      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: e.type === "gave" ? t.debit100 : t.credit100 }}>
                        <T size={16} weight="600" color={e.type === "gave" ? t.debit800 : t.credit800}>
                          {e.type === "gave" ? "↑" : "↓"}
                        </T>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T size={16} weight="500" numberOfLines={1}>
                          {e.note || (e.type === "gave" ? `You gave ${first}` : `You got from ${first}`)}
                        </T>
                        <T size={13} color={t.slate500} numberOfLines={1}>
                          {day(e.date)} · {e.after > 0 ? `${first} owes ${formatMoney(e.after, cur)}` : e.after < 0 ? `you owe ${formatMoney(-e.after, cur)}` : "settled"}
                        </T>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <T size={16} weight="600" color={e.type === "gave" ? t.debit700 : t.credit700} num ls={0}>
                          {formatMoney(e.amount, cur)}
                        </T>
                        <T size={11} color={t.slate500}>
                          {e.type === "gave" ? "gave" : "got"}
                        </T>
                      </View>
                    </View>
                  </SwipeRow>
                ))}
              </ListCard>
            )}
          </View>

          <Card style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
            <Pressable onPress={() => setEditOpen(!editOpen)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 2 }}>
              <T size={14} weight="600" color={t.slate600}>
                Edit {person.name}
              </T>
              <View style={{ transform: [{ rotate: editOpen ? "180deg" : "0deg" }], opacity: 0.7 }}>
                <Icon name="chevronDown" size={18} color={t.slate600} />
              </View>
            </Pressable>
            {editOpen && (
              <View style={{ marginTop: 16, gap: 20 }}>
                <Rename id={id} name={person.name} onSaved={q.reload} />
                <View style={{ borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16 }}>
                  <T size={14} color={t.slate600} style={{ marginBottom: 12 }}>
                    Removes {person.name} and all of their history. This can&apos;t be undone.
                  </T>
                  <Button
                    label={`Delete ${person.name}`}
                    kind="danger"
                    onPress={() =>
                      confirm({
                        message: `Delete ${person.name} and all of their history?`,
                        confirmLabel: "Delete",
                        run: async () => {
                          const r = await act("deleteLoanPerson", { args: [id] });
                          if (r.ok) goTo(r.go, "/loans");
                          return r;
                        },
                      })
                    }
                  />
                </View>
              </View>
            )}
          </Card>
        </View>
      </Screen>
    </Page>
  );
}

function Rename({ id, name, onSaved }: { id: string; name: string; onSaved: () => void }) {
  const act = useAct();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Label>Name</Label>
        <Field value={value} onChangeText={setValue} maxLength={60} />
      </View>
      <FormError error={error} />
      <Button
        label={busy ? "Saving…" : "Save name"}
        kind="secondary"
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setBusy(true);
          const r = await act("renameLoanPerson", { args: [id], form: { name: value } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          tap();
          onSaved();
        }}
      />
    </View>
  );
}
