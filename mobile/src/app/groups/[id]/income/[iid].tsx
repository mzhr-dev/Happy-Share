import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CURRENCIES, formatMoney, toMajorString, toMinor } from "@shared/money";
import { commissionOf, toPercent } from "@shared/office";
import { canManage } from "@shared/roles";
import { DateField, Field, Label, Select, todayISO } from "@/components/form";
import { FormScreen } from "@/components/form-screen";
import { officeTeam } from "@/components/office/expense-form";
import { useConfirm } from "@/components/sheet";
import { IncomeSkeleton } from "@/components/skeletons";
import { Button, Card, LoadError, T } from "@/components/ui";
import { FORM_MAX_AGE, useAct, useApi, type GroupResponse, type IncomeResponse } from "@/lib/api";
import { success } from "@/lib/haptics";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** Money that came in: /income/new adds, anything else changes that one. */
export default function Income() {
  const { id, iid } = useLocalSearchParams<{ id: string; iid: string }>();
  const fresh = iid === "new";
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  const q = useApi<IncomeResponse>(fresh ? null : `/api/v1/groups/${id}/income/${iid}`, { maxAge: FORM_MAX_AGE });
  if (g.data && (fresh || q.data)) return <Form id={id} g={g.data} income={q.data} />;
  const error = g.error || q.error;
  return error ? <LoadError error={error} onRetry={() => (g.reload(), q.reload())} /> : <IncomeSkeleton title={fresh ? "Add income" : "Income"} />;
}

function Form({ id, g, income }: { id: string; g: GroupResponse; income: IncomeResponse | null }) {
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  const meId = g.me.memberId;
  const manages = canManage(g.me.role);
  const cur = g.group.currency;
  const people = officeTeam(g);
  if (income?.memberId && !people.some((p) => p.id === income.memberId)) people.push({ id: income.memberId, name: income.memberName ?? "Someone", job: "", earns: false, percent: income.percent });
  const own = (mid: string) => String(people.find((p) => p.id === mid)?.percent ?? "");
  const [description, setDescription] = useState(income?.description ?? "");
  const [amount, setAmount] = useState(income ? toMajorString(income.amount) : "");
  const [date, setDate] = useState(income?.date.slice(0, 10) ?? todayISO());
  const [memberId, setMemberId] = useState(income ? income.memberId ?? "" : manages ? "" : meId);
  const [percent, setPercent] = useState(income ? String(income.percent ?? "") : manages ? "" : own(meId));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const earns = commissionOf(toMinor(amount) ?? 0, toPercent(percent));
  const who = people.find((p) => p.id === memberId);

  const save = async () => {
    setError(undefined);
    if (!description.trim()) return setError("Write what came in.");
    setBusy(true);
    const r = await act("saveIncome", { args: [id, income?.id ?? ""], form: { description, amount, date, memberId, percent } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    success();
    goTo(r.go, `/groups/${id}`);
  };

  return (
    <FormScreen title={income ? "Income" : "Add income"} subtitle={g.group.name} label={busy ? (manages ? "Saving…" : "Sending…") : !manages ? "Send for approval" : income ? "Save changes" : "Save income"} onSave={save} busy={busy} error={error} fallback={`/groups/${id}`}>
      <Card style={{ padding: 20, gap: 20 }}>
        <View>
          <Label>What came in?</Label>
          <Field value={description} onChangeText={setDescription} maxLength={120} autoFocus={!income} placeholder="e.g. Website project, shop sales" />
        </View>
        <View>
          <Label>How much?</Label>
          <Field big prefix={CURRENCIES[cur]?.symbol ?? cur} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Amount" />
        </View>
        <View>
          <Label>Date</Label>
          <DateField value={date} onChange={setDate} />
        </View>
        {manages && (
          <View>
            <Label hint="(optional)">Who brought it in?</Label>
            <Select
              title="Who brought it in?"
              value={memberId}
              onChange={(v) => {
                setMemberId(v);
                setPercent(own(v));
              }}
              options={[{ value: "", label: "Nobody in particular" }, ...people.map((p) => ({ value: p.id, label: `${p.name}${p.id === meId ? " (you)" : ""}${p.percent != null ? `, ${p.percent}% commission` : ""}` }))]}
            />
          </View>
        )}
        {manages && memberId ? (
          <View>
            <Label>Their commission</Label>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 88 }}>
                <Field value={percent} onChangeText={setPercent} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Commission percent" />
              </View>
              <T size={15} color={t.slate600} style={{ flex: 1 }}>
                {earns > 0 ? `% adds ${formatMoney(earns, cur)} to ${memberId === meId ? "your" : `${who?.name}'s`} pay` : "% of this income"}
              </T>
            </View>
          </View>
        ) : null}
        {!manages && (
          <View style={{ borderRadius: 12, backgroundColor: t.credit50, paddingHorizontal: 16, paddingVertical: 12 }}>
            <T size={14} color={t.credit900}>
              {earns > 0 ? `You earn ${percent}%: ${formatMoney(earns, cur)}, once an admin or manager approves it.` : `An admin or manager approves it, then your ${percent}% commission is added to your pay.`}
            </T>
          </View>
        )}
      </Card>
      {income && (
        <View style={{ marginTop: 16 }}>
          <Button
            label="Delete income"
            kind="danger"
            onPress={() =>
              confirm({
                message: `Delete "${income.description}"?${income.percent ? ` ${income.memberName}'s commission on it goes too.` : ""}`,
                confirmLabel: "Delete income",
                run: async () => {
                  const r = await act("deleteIncome", { args: [id, income.id] });
                  if (r.ok) goTo(r.go, `/groups/${id}`);
                  return r;
                },
              })
            }
          />
        </View>
      )}
    </FormScreen>
  );
}
