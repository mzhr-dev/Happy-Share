import { useState } from "react";
import { Pressable, View } from "react-native";
import { CATEGORIES, guessCategory } from "@shared/categories";
import { CURRENCIES, formatMoney, toMinor } from "@shared/money";
import { staffParts, toPercent } from "@shared/office";
import { describeSchedule, type Frequency } from "@shared/schedule";
import { Check, ChoiceChips, DateField, Field, Hint, Label, Select, Toggle, todayISO } from "@/components/form";
import { Avatar, Card, HAIR, T } from "@/components/ui";
import { useAct, type GroupResponse, type OfficeTeamMember } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

/** Who an office form can pick. Copies saved by an older version don't have it: use the group's people. */
export const officeTeam = (g: GroupResponse): OfficeTeamMember[] =>
  g.staff ?? g.members.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name, job: m.job ?? "", earns: true, percent: null }));

export type OfficeStart = { description: string; amount: string; category: string; date: string; payerId: string; ownMoney: boolean; percent: number; members: string[]; repeat?: Frequency };

/**
 * An office expense, like the website's form: the office pays unless someone used their own money,
 * staff can cover a percentage of it, and it can repeat. With `billId` it changes a repeating expense.
 */
export function useOfficeExpenseForm({ groupId, currency, people, meId, manages, approval, expenseId = "", billId, start, repeat: firstRepeat = "none", onDone }: {
  groupId: string;
  currency: string;
  people: OfficeTeamMember[];
  meId: string;
  manages: boolean;
  approval: boolean;
  expenseId?: string;
  billId?: string;
  start?: OfficeStart;
  repeat?: "none" | Frequency;
  onDone: (go?: string) => void;
}) {
  const t = useTheme();
  const act = useAct();
  const [description, setDescription] = useState(start?.description ?? "");
  const [amount, setAmount] = useState(start?.amount ?? "");
  const [category, setCategory] = useState(start?.category ?? "general");
  const [touched, setTouched] = useState(!!start);
  const [date, setDate] = useState(start?.date ?? todayISO());
  const [repeat, setRepeat] = useState<"none" | Frequency>(start?.repeat ?? firstRepeat);
  const [payer, setPayer] = useState(start?.ownMoney ? start.payerId : ""); // "" = the office
  const [shared, setShared] = useState(!!start?.percent);
  const [percent, setPercent] = useState(start?.percent ? String(start.percent) : "50");
  const earners = people.filter((p) => p.earns);
  const [members, setMembers] = useState<string[]>(start?.percent ? start.members : (earners.length ? earners : people.filter((p) => p.id !== meId)).map((p) => p.id));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const money = (n: number) => formatMoney(n, currency);
  const total = toMinor(amount) ?? 0;
  const pct = toPercent(percent);
  const ticked = people.filter((p) => members.includes(p.id)).map((p) => p.id);
  const parts = shared && pct ? staffParts(total, pct, ticked) : [];
  const covered = parts.reduce((a, p) => a + p.amount, 0);
  const nameOf = (p: { id: string; name: string }) => (p.id === meId ? "You" : p.name);
  const day = new Date(`${date}T12:00:00Z`);
  const payers = people.filter((p) => manages || p.id === meId || p.id === payer);

  const submit = async () => {
    setError(undefined);
    if (!description.trim()) return setError("Write what it was for.");
    if (shared && !pct) return setError("Enter how many percent staff cover, from 1 to 100.");
    if (shared && ticked.length === 0) return setError("Tick who covers the staff part.");
    const input = { description, amount, category, date, splitType: "equal", payers: [{ memberId: payer || meId, amount }], splits: [], repeat, office: { ownMoney: !!payer, percent: shared ? pct! : 0, members: shared ? ticked : [] } };
    setBusy(true);
    const r = billId ? await act("saveBill", { args: [groupId, billId], input }) : await act("saveExpense", { args: [groupId, expenseId], input });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    success();
    onDone(r.go);
  };

  const body = (
    <View style={{ gap: 16 }}>
      <Card style={{ padding: 20, gap: 20 }}>
        <View>
          <Label>What was it for?</Label>
          <Field
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              if (!touched) setCategory(guessCategory(v) ?? "general");
            }}
            maxLength={120}
            autoFocus={!start}
            placeholder="e.g. Rent, printer paper, tea"
          />
        </View>
        <View>
          <Label>How much?</Label>
          <Field big prefix={CURRENCIES[currency]?.symbol ?? currency} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Amount" />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Label>{billId ? "Next date" : repeat !== "none" ? "First date" : "Date"}</Label>
            <DateField value={date} onChange={setDate} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>Category</Label>
            <Select
              title="Category"
              value={category}
              onChange={(v) => {
                setCategory(v);
                setTouched(true);
              }}
              options={Object.entries(CATEGORIES).map(([value, c]) => ({ value, label: `${c.icon} ${c.label}` }))}
            />
          </View>
        </View>
        {!expenseId && manages && (
          <View>
            <Label>Does it repeat?</Label>
            <Select
              title="Does it repeat?"
              value={repeat}
              onChange={setRepeat}
              options={[
                ...(billId ? [] : [{ value: "none" as const, label: "Just once" }]),
                { value: "daily", label: "Every day" },
                { value: "weekly", label: "Every week" },
                { value: "monthly", label: "Every month" },
              ]}
            />
            {repeat !== "none" && !Number.isNaN(day.getTime()) && <Hint>{`🔁 ${describeSchedule(repeat, repeat === "monthly" ? day.getUTCDate() : null, day)}. It's written in the ledger by itself.`}</Hint>}
          </View>
        )}
      </Card>

      <Card style={{ padding: 20 }}>
        <Label>Who paid?</Label>
        <ChoiceChips value={payer} onChange={setPayer} options={[{ value: "", label: "🏢 The office" }, ...payers.map((p) => ({ value: p.id, label: nameOf(p) }))]} />
        {payer ? <Hint style={{ marginTop: 12 }}>{payer === meId ? "You used your own money. It's added to your pay, so the office gives it back." : "They used their own money. It's added to their pay, so the office gives it back."}</Hint> : null}
      </Card>

      {manages && (
        <Card style={{ padding: 20 }}>
          <Toggle value={shared} onChange={setShared} label="Staff cover part of it" hint="Their part comes off their pay." />
          {shared && (
            <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: HAIR, borderTopColor: t.rule }}>
              <ChoiceChips value={percent} onChange={setPercent} options={["10", "25", "50", "100"].map((v) => ({ value: v, label: `${v}%` }))} />
              <View style={{ marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 96 }}>
                  <Field value={percent} onChangeText={setPercent} keyboardType="decimal-pad" accessibilityLabel="Percent staff cover" />
                </View>
                <T size={15} color={t.slate600}>
                  % of the amount
                </T>
              </View>
              <View style={{ marginTop: 8 }}>
                {people.map((p, i) => {
                  const on = members.includes(p.id);
                  const part = parts.find((x) => x.memberId === p.id)?.amount;
                  return (
                    <Pressable
                      key={p.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={nameOf(p)}
                      onPress={() => {
                        tap();
                        setMembers(on ? members.filter((m) => m !== p.id) : [...members, p.id]);
                      }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: i ? HAIR : 0, borderTopColor: t.rule }}
                    >
                      <Check on={on} />
                      <Avatar name={p.name} id={p.id} size="sm" />
                      <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                        {nameOf(p)}
                      </T>
                      {part ? (
                        <T size={14} weight="600" num ls={0}>
                          {money(part)}
                        </T>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
              {covered > 0 && (
                <View style={{ marginTop: 8, borderRadius: 12, backgroundColor: t.credit50, paddingHorizontal: 16, paddingVertical: 12 }}>
                  <T size={14} color={t.credit900}>
                    {`Staff cover ${money(covered)}, the office pays ${money(total - covered)}.`}
                  </T>
                </View>
              )}
            </View>
          )}
        </Card>
      )}
    </View>
  );
  return { body, submit, busy, error, label: busy ? (approval ? "Sending…" : "Saving…") : approval ? "Send for approval" : expenseId || billId ? "Save changes" : "Save expense" };
}
