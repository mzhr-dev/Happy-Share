import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { CURRENCIES, formatMoney, toMajorString } from "@shared/money";
import { monthLabel } from "@shared/report";
import { ASKABLE, isSalaryKind, SALARY_KIND_KEYS, SALARY_KINDS, type SalaryKind, type SalaryPersonPage } from "@shared/salary";
import { ChoiceChips, DateField, Field, Label, todayISO } from "@/components/form";
import { MonthNav } from "@/components/month-nav";
import { SalarySkeleton } from "@/components/skeletons";
import { SwipeRow } from "@/components/swipe-row";
import { Button, Card, Chevron, FormError, HAIR, ListCard, LoadError, Page, PageHeader, Row, Screen, SectionTitle, T } from "@/components/ui";
import { useAct, useApi } from "@/lib/api";
import { shortDate } from "@/lib/format";
import { success, tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

/** One person's salary for a month, worked out like a payslip. Your own, or anyone's for admins and managers. */
export default function Salary() {
  const { id, mid, month: asked } = useLocalSearchParams<{ id: string; mid: string; month?: string }>();
  const t = useTheme();
  const act = useAct();
  const [month, setMonth] = useState<string | null>(asked ?? null);
  const q = useApi<SalaryPersonPage>(`/api/v1/groups/${id}/salary/${mid}${month ? `?month=${month}` : ""}`);
  const d = q.data;
  if (!d) return q.error ? <LoadError error={q.error} onRetry={q.reload} title="Salary" /> : <SalarySkeleton />;
  const m = (n: number) => formatMoney(n, d.currency);
  const s = d.sheet;
  const lines = [
    { label: "Salary", value: s.salary ?? 0, show: true },
    { label: s.carried > 0 ? "Unpaid from earlier months" : "Taken ahead in earlier months", value: s.carried, show: s.carried !== 0 },
    ...SALARY_KIND_KEYS.map((k) => ({ label: SALARY_KINDS[k].label, value: SALARY_KINDS[k].sign * s[k], show: s[k] > 0 })),
  ].filter((l) => l.show);

  return (
    <Page>
      <PageHeader title={d.isMe ? "My salary" : d.member.name} subtitle={d.groupName} fallback={`/groups/${id}`} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
          <MonthNav month={d.month} thisMonth={d.thisMonth} onChange={setMonth} />
          <View style={{ gap: 24 }}>
            <Card pad={20}>
              <T size={15} color={t.slate600}>
                {s.left < 0 ? "Taken more than earned" : s.left === 0 && s.salary ? "All paid" : d.isMe && !d.manages ? "Still to get" : "Left to pay"}
              </T>
              <T size={40} weight="600" color={s.left < 0 ? t.debit700 : t.ink} num lh={1.05} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
                {m(Math.abs(s.left))}
              </T>
              <View style={{ marginTop: 20, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 8 }}>
                {lines.map((l) => (
                  <View key={l.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                    <T size={15} color={t.slate600} style={{ flex: 1 }}>
                      {l.label}
                    </T>
                    <T size={15} weight="600" num ls={0}>
                      {l.value < 0 ? `− ${m(-l.value)}` : m(l.value)}
                    </T>
                  </View>
                ))}
              </View>
              {s.salary === null && (
                <T size={14} color={t.slate500} style={{ marginTop: 12 }}>
                  {d.manages ? "No salary set yet. Set it below." : "An admin or manager hasn't set your salary yet."}
                </T>
              )}
            </Card>

            {d.manages && s.salary === null && <RateForm key={`r-${d.month}`} id={id} mid={mid} d={d} />}
            <EntryForm key={d.month} id={id} mid={mid} d={d} />

            {d.waiting.length > 0 && (
              <View>
                <SectionTitle style={{ marginBottom: 8 }}>Waiting for approval</SectionTitle>
                <ListCard>
                  {d.waiting.map((w) => (
                    <Row key={w.id} onPress={() => (tap(), router.push(`/groups/${id}/approvals`))} style={{ paddingVertical: 12 }}>
                      <T size={15}>⏳</T>
                      <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                        {w.summary}
                      </T>
                      <Chevron />
                    </Row>
                  ))}
                </ListCard>
              </View>
            )}

            <View>
              <SectionTitle style={{ marginBottom: 8 }}>{`In ${monthLabel(d.month)}`}</SectionTitle>
              {d.entries.length === 0 ? (
                <Card style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
                  <T size={15} color={t.slate600} center>
                    No advances or payments yet.
                  </T>
                </Card>
              ) : (
                <ListCard>
                  {d.entries.map((e) => {
                    const k = isSalaryKind(e.kind) ? SALARY_KINDS[e.kind] : null;
                    const row = (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: t.sheet }}>
                        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
                          <T size={20} lh={1.2}>
                            {k?.icon}
                          </T>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T size={16} weight="500" numberOfLines={1}>
                            {k?.label ?? e.kind}
                          </T>
                          <T size={13} color={t.slate500} numberOfLines={1}>
                            {shortDate(e.date)}
                            {e.note ? `: ${e.note}` : ""}
                          </T>
                        </View>
                        <T size={14} weight="600" num ls={0}>
                          {m(e.amount)}
                        </T>
                      </View>
                    );
                    return d.manages ? (
                      <SwipeRow key={e.id} message={`Delete this ${k?.short.toLowerCase() ?? "entry"} of ${m(e.amount)}?`} onDelete={() => act("deleteSalaryEntry", { args: [id, e.id] })}>
                        {row}
                      </SwipeRow>
                    ) : (
                      <View key={e.id}>{row}</View>
                    );
                  })}
                </ListCard>
              )}
              {d.manages && d.entries.length > 0 && (
                <T size={12} color={t.slate500} style={{ marginTop: 8 }}>
                  Swipe one to the left to delete it.
                </T>
              )}
            </View>

            {d.manages && s.salary !== null && <RateForm key={`r-${d.month}`} id={id} mid={mid} d={d} />}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}

const MANAGER_KINDS: SalaryKind[] = ["paid", ...SALARY_KIND_KEYS.filter((k) => k !== "paid")];

/** Pay, give an advance, a bonus... Staff ask for an advance or for money they spent on the office. */
function EntryForm({ id, mid, d }: { id: string; mid: string; d: SalaryPersonPage }) {
  const t = useTheme();
  const act = useAct();
  const kinds = d.manages ? MANAGER_KINDS : ASKABLE;
  const [kind, setKind] = useState<SalaryKind>(kinds[0]!);
  const [typed, setTyped] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  // Paying starts with everything that's left; anything typed wins.
  const amount = typed ?? (kind === "paid" && d.sheet.left > 0 ? toMajorString(d.sheet.left) : "");
  const info = SALARY_KINDS[kind];
  return (
    <Card style={{ padding: 20, gap: 16 }}>
      <T size={17} weight="600">
        {d.manages ? `Pay ${d.isMe ? "yourself" : d.member.name} or add something` : "Ask for money"}
      </T>
      <ChoiceChips
        value={kind}
        onChange={(k) => {
          setKind(k);
          setDone("");
        }}
        options={kinds.map((k) => ({ value: k, label: `${SALARY_KINDS[k].icon} ${d.manages ? SALARY_KINDS[k].short : k === "advance" ? "I need an advance" : "I spent for the office"}` }))}
      />
      <T size={13} color={t.slate500}>
        {info.hint}
      </T>
      <View>
        <Label>Amount ({CURRENCIES[d.currency]?.symbol ?? d.currency})</Label>
        <Field value={amount} onChangeText={setTyped} keyboardType="decimal-pad" placeholder="0" />
      </View>
      <View>
        <Label>Date</Label>
        <DateField value={date} onChange={setDate} />
      </View>
      <View>
        <Label hint="(optional)">Note</Label>
        <Field value={note} onChangeText={setNote} maxLength={120} placeholder={kind === "spent" ? "e.g. Printer paper" : "e.g. Bank transfer"} />
      </View>
      <FormError error={error} />
      {done ? (
        <T size={14} weight="500" color={t.credit700}>
          {done}
        </T>
      ) : null}
      <Button
        label={busy ? (d.manages ? "Saving…" : "Sending…") : d.manages ? (kind === "paid" ? "Save payment" : `Save ${info.short.toLowerCase()}`) : "Send for approval"}
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setDone("");
          setBusy(true);
          const r = await act("addSalaryEntry", { args: [id, mid, d.month], form: { kind, amount, date, note } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          success();
          setTyped(null);
          setNote("");
          setDone(d.manages ? "Saved ✓" : "Sent ✓ An admin or manager will review it.");
        }}
      />
    </Card>
  );
}

function RateForm({ id, mid, d }: { id: string; mid: string; d: SalaryPersonPage }) {
  const t = useTheme();
  const act = useAct();
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const salary = d.sheet.salary === null ? "" : toMajorString(d.sheet.salary);
  return (
    <Card style={{ padding: 20, gap: 12 }}>
      <T size={17} weight="600">
        Monthly salary
      </T>
      <T size={13} color={t.slate500}>
        Counts from {monthLabel(d.month)} on. Earlier months keep what they had.
      </T>
      <Field prefix={CURRENCIES[d.currency]?.symbol ?? d.currency} value={typed ?? salary} onChangeText={setTyped} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Monthly salary" />
      <FormError error={error} />
      {saved && (
        <T size={14} weight="500" color={t.credit700}>
          Saved ✓
        </T>
      )}
      <Button
        kind={salary ? "secondary" : "primary"}
        label={busy ? "Saving…" : salary ? "Change salary" : "Set salary"}
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setSaved(false);
          setBusy(true);
          const r = await act("setSalary", { args: [id, mid, d.month], form: { amount: typed ?? salary } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          success();
          setSaved(true);
        }}
      />
    </Card>
  );
}
