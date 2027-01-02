import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, View } from "react-native";
import { CURRENCIES, formatMoney, toMajorString } from "@shared/money";
import { byMonth, entryWords, payHead, payLines, payslipText, payWords } from "@shared/office";
import { monthLabel } from "@shared/report";
import { ASKABLE, ENTRY_KINDS, isSalaryKind, SALARY_KINDS, type SalaryEntryLine, type SalaryKind, type SalaryPersonPage } from "@shared/salary";
import { ChoiceChips, DateField, Field, Label, todayISO } from "@/components/form";
import { MonthNav } from "@/components/month-nav";
import { SharedExpenses } from "@/components/office/shared-book";
import { SalarySkeleton } from "@/components/skeletons";
import { SwipeRow } from "@/components/swipe-row";
import { Button, Card, Chevron, FormError, HAIR, ListCard, LoadError, Page, PageHeader, Row, Screen, SectionTitle, T } from "@/components/ui";
import { useAct, useApi } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { appPath } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** One person's salary for a month, worked out like a payslip. Your own, or anyone's for admins and managers. */
export default function Salary() {
  const { id, mid, month: asked } = useLocalSearchParams<{ id: string; mid: string; month?: string }>();
  const t = useTheme();
  const [month, setMonth] = useState<string | null>(asked ?? null);
  const q = useApi<SalaryPersonPage>(`/api/v1/groups/${id}/salary/${mid}${month ? `?month=${month}` : ""}`);
  const d = q.data;
  if (!d) return q.error ? <LoadError error={q.error} onRetry={q.reload} title="Salary" /> : <SalarySkeleton />;
  const m = (n: number) => formatMoney(n, d.currency);
  const s = d.sheet;
  const percent = d.member.percent ?? null;
  const lines = payLines(s);
  const own = d.isMe && !d.manages;
  const earlier = byMonth(d.earlier ?? []);

  return (
    <Page>
      <PageHeader title={d.isMe ? "My pay" : d.member.name} subtitle={d.groupName} fallback={`/groups/${id}`} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
          <MonthNav month={d.month} thisMonth={d.thisMonth} onChange={setMonth} />
          <View style={{ gap: 24 }}>
            <Card pad={20}>
              <T size={15} color={t.slate600}>
                {payHead(s, own)}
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
              {s.left < 0 && d.payBackTo ? (
                <View style={{ marginTop: 16 }}>
                  <Button label={own ? "I paid it back" : "They paid it back"} kind="secondary" onPress={() => router.push(`/groups/${id}/settle?from=${mid}&to=${d.payBackTo}&amount=${toMajorString(-s.left)}`)} />
                </View>
              ) : null}
              {lines.length === 0 && !s.salary && percent === null && (
                <T size={14} color={t.slate500}>
                  {d.manages ? "No pay set yet." : "An admin or manager hasn't set your pay yet."}
                </T>
              )}
              {(d.manages || s.salary || percent !== null) && (
                <View style={{ marginTop: 16, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, backgroundColor: t.slate50, paddingHorizontal: 16, paddingVertical: 12 }}>
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="500">
                      {payWords(s.salary, percent, d.currency)}
                    </T>
                    {d.member.job ? (
                      <T size={13} color={t.slate500}>
                        {d.member.job}
                      </T>
                    ) : null}
                  </View>
                  {d.manages && (
                    <T size={14} weight="600" color={t.credit700} accessibilityRole="button" onPress={() => (tap(), router.push(`/groups/${id}/staff/${mid}`))} style={{ paddingVertical: 6 }}>
                      {s.salary || percent !== null ? "Change pay" : "Set pay"}
                    </T>
                  )}
                </View>
              )}
            </Card>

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
                    Nothing added or taken off yet.
                  </T>
                </Card>
              ) : (
                <Entries rows={d.entries} d={d} id={id} />
              )}
              {d.manages && d.entries.some((e) => !e.auto) && (
                <T size={12} color={t.slate500} style={{ marginTop: 8 }}>
                  Swipe one to the left to delete it. Commission and parts of expenses change with their income or expense.
                </T>
              )}
            </View>

            {earlier.map((x) => (
              <View key={x.month}>
                <SectionTitle style={{ marginBottom: 8 }}>{monthLabel(x.month)}</SectionTitle>
                <Entries rows={x.lines} d={d} id={id} />
              </View>
            ))}
            {d.book ? <SharedExpenses b={d.book} groupId={id} memberId={mid} currency={d.currency} isMe={d.isMe} /> : null}
            {lines.length > 0 && <Button label="Share on WhatsApp" kind="secondary" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(payslipText(d))}`)} />}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}

/** What was added to someone's pay and what came off, line by line. */
function Entries({ rows, d, id }: { rows: SalaryEntryLine[]; d: SalaryPersonPage; id: string }) {
  const t = useTheme();
  const act = useAct();
  const m = (n: number) => formatMoney(n, d.currency);
  return (
    <ListCard>
      {rows.map((e) => {
        const w = entryWords(e, d.isMe, d.currency);
        const payment = e.kind === "repaid" || e.kind === "received";
        const key = e.kind + e.id;
        const row = (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: t.sheet }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
              <T size={20} lh={1.2}>
                {w.icon}
              </T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={16} weight="500" numberOfLines={1}>
                {w.title}
              </T>
              <T size={13} color={t.slate500} numberOfLines={1}>
                {w.sub}
              </T>
            </View>
            <T size={14} weight="600" num ls={0} color={w.plus ? t.credit700 : t.ink}>
              {w.plus ? "+ " : "− "}
              {m(e.amount)}
            </T>
          </View>
        );
        if (e.path)
          return (
            <Pressable key={key} accessibilityRole="link" onPress={() => (tap(), router.push(appPath(e.path) as never))}>
              {row}
            </Pressable>
          );
        if (!d.manages || (e.auto && !payment)) return <View key={key}>{row}</View>;
        const what = payment ? "payment" : isSalaryKind(e.kind) ? SALARY_KINDS[e.kind].short.toLowerCase() : "entry";
        return (
          <SwipeRow key={key} message={`Delete this ${what} of ${m(e.amount)}?`} onDelete={() => act(payment ? "deleteSettlement" : "deleteSalaryEntry", { args: [id, e.id] })}>
            {row}
          </SwipeRow>
        );
      })}
    </ListCard>
  );
}

const MANAGER_KINDS: SalaryKind[] = ["earning", "paid", ...ENTRY_KINDS.filter((k) => k !== "paid" && k !== "earning")];

/** Write down earnings, pay, give an advance, a bonus... Staff ask for an advance or for money they spent on the office. */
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
        {d.manages ? `Add earnings or pay ${d.isMe ? "yourself" : d.member.name}` : "Ask for money"}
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
        <Label hint="(optional)">{kind === "earning" ? "What for?" : "Note"}</Label>
        <Field value={note} onChangeText={setNote} maxLength={120} placeholder={kind === "earning" ? "e.g. Website for a client" : kind === "spent" ? "e.g. Printer paper" : "e.g. Bank transfer"} />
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
