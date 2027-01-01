import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { CURRENCIES, toMajorString } from "@shared/money";
import { canManage, needsApproval } from "@shared/roles";
import { DateField, Field, Label, Select, todayISO } from "@/components/form";
import { fontFor } from "@/components/text";
import { SettleSkeleton } from "@/components/skeletons";
import { Button, Card, FormError, LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { FORM_MAX_AGE, useAct, useApi, type GroupResponse } from "@/lib/api";
import { success } from "@/lib/haptics";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** Settle up: record money handed over (the website's settle page). */
export default function Settle() {
  const { id, from, to, amount } = useLocalSearchParams<{ id: string; from?: string; to?: string; amount?: string }>();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <SettleSkeleton />;
  return <Form id={id} data={q.data} sp={{ from, to, amount }} />;
}

function Form({ id, data, sp }: { id: string; data: GroupResponse; sp: { from?: string; to?: string; amount?: string } }) {
  const t = useTheme();
  const act = useAct();
  const meId = data.me.memberId;
  const people = data.members.filter((m) => m.active).sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const ids = new Set(people.map((p) => p.id));
  // Default: the first suggested payment that involves me, else the first suggestion.
  const suggestion = data.transfers.find((x) => x.from === meId || x.to === meId) ?? data.transfers[0];
  const dFrom = sp.from && ids.has(sp.from) ? sp.from : suggestion?.from ?? meId;
  const dTo = sp.to && ids.has(sp.to) ? sp.to : suggestion?.to ?? people.find((p) => p.id !== dFrom)?.id ?? "";
  const dAmount = sp.amount ?? (suggestion && !sp.from ? toMajorString(suggestion.amount) : "");
  const [fromId, setFrom] = useState(dFrom);
  const [toId, setTo] = useState(dTo);
  const [amt, setAmt] = useState(dAmount);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // Members record only payments they made or received: picking someone else on one side puts you on the other.
  const ownOnly = !canManage(data.me.role);
  const other = people.find((p) => p.id !== meId)?.id ?? "";
  const pickFrom = (v: string) => {
    setFrom(v);
    if (ownOnly && v !== meId) setTo(meId);
    else if (v === toId) setTo(v === meId ? other : meId);
  };
  const pickTo = (v: string) => {
    setTo(v);
    if (ownOnly && v !== meId) setFrom(meId);
    else if (v === fromId) setFrom(v === meId ? other : meId);
  };
  const approval = needsApproval(data.group, data.me.role);
  const cur = data.group.currency;
  const options = people.map((p) => ({ value: p.id, label: p.id === meId ? `${p.name} (you)` : p.name }));

  return (
    <Page>
      <PageHeader title="Settle up" subtitle={data.group.name} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
          <T size={14} color={t.slate600} style={{ marginBottom: 16 }}>
            Once money is handed over (cash, bank transfer or a payment app), save it here so Paynest takes it off what they owe.
          </T>
          <Card style={{ padding: 20, gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Label>Who paid</Label>
                <Select title="Who paid" value={fromId} onChange={pickFrom} options={options} />
              </View>
              <T size={16} color={t.slate400} style={{ paddingBottom: 12 }}>
                →
              </T>
              <View style={{ flex: 1 }}>
                <Label>Who received</Label>
                <Select title="Who received" value={toId} onChange={pickTo} options={options} />
              </View>
            </View>
            <View>
              <Label>Amount ({CURRENCIES[cur]?.symbol ?? cur})</Label>
              <Field value={amt} onChangeText={setAmt} keyboardType="decimal-pad" placeholder="0" style={{ fontSize: 18, fontFamily: fontFor("600"), fontVariant: ["tabular-nums"] }} />
            </View>
            <View>
              <Label>Date</Label>
              <DateField value={date} onChange={setDate} />
            </View>
            <View>
              <Label hint="(optional)">Note</Label>
              <Field value={note} onChangeText={setNote} maxLength={120} placeholder="e.g. bank transfer" />
            </View>
            <FormError error={error} />
            <Button
              label={busy ? (approval ? "Sending…" : "Saving…") : approval ? "Send for approval" : "Save payment"}
              disabled={busy}
              onPress={async () => {
                setError(undefined);
                setBusy(true);
                const r = await act("recordSettlement", { args: [id], form: { from: fromId, to: toId, amount: amt, date, note } });
                setBusy(false);
                if (!r.ok) return setError(r.error);
                success();
                goTo(r.go, `/groups/${id}`);
              }}
            />
          </Card>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}
