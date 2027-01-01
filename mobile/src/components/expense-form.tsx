import { useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { CATEGORIES, guessCategory } from "@shared/categories";
import { recordsOnly } from "@shared/group-kinds";
import { CURRENCIES, formatMoney, toMinor } from "@shared/money";
import { describeSchedule, nextOccurrence, type Frequency } from "@shared/schedule";
import { computeSplit } from "@shared/split";
import { useAct } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { Check, ChoiceChips, DateField, Field, Label, Segmented, Select, todayISO } from "./form";
import { fontFor, T } from "./text";
import { Avatar, Card, FormError, HAIR, Icon } from "./ui";

type Person = { id: string; name: string };
/** "Don't split" (just record it, for offices and homes), "Equally" or "Custom amounts". */
type Mode = "none" | "equal" | "exact";
export type ExpenseInitial = {
  description: string;
  amount: string;
  category: string;
  date: string;
  splitType: "equal" | "exact";
  payers: { memberId: string; amount: string }[];
  splits: { memberId: string; value: string }[];
};

/** A small right-aligned amount box (custom split, several payers). */
function MiniAmount({ value, onChange, label, width = 112 }: { value: string; onChange: (v: string) => void; label: string; width?: number }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      keyboardType="decimal-pad"
      placeholder="0"
      placeholderTextColor={t.slate400}
      selectionColor={t.credit700}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={{ width, textAlign: "right", fontFamily: fontFor("400"), fontSize: 16, color: t.ink, borderRadius: 12, borderWidth: HAIR, borderColor: focus ? t.credit700 : t.slate300, backgroundColor: t.sheet, paddingHorizontal: 12, paddingVertical: 8, fontVariant: ["tabular-nums"] }}
    />
  );
}

function Remaining({ label, done, target, format }: { label: string; done: number; target: number; format: (n: number) => string }) {
  const t = useTheme();
  if (target <= 0) return null;
  const left = target - done;
  return (
    <View style={{ marginTop: 12, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: left === 0 ? t.credit50 : t.amber50 }}>
      <T size={14} color={left === 0 ? t.credit800 : t.amber900}>
        {left === 0 ? `✓ All ${format(target)} ${label}` : left > 0 ? `${format(done)} of ${format(target)} ${label}, ${format(left)} left` : `${format(-left)} too much (${format(done)} of ${format(target)})`}
      </T>
    </View>
  );
}

function RepeatHint({ date, frequency }: { date: string; frequency: Frequency }) {
  const t = useTheme();
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const day = frequency === "monthly" ? d.getUTCDate() : null;
  const next = nextOccurrence(d, frequency, day);
  return (
    <View style={{ marginTop: 8, borderRadius: 8, backgroundColor: t.credit50, paddingHorizontal: 12, paddingVertical: 8 }}>
      <T size={14} color={t.credit900}>
        🔁 {describeSchedule(frequency, day, d)}. The next one is added by itself on{" "}
        <T size={14} weight="700" color={t.credit900}>
          {next.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
        </T>
        , with the same people and split. You can pause it any time.
      </T>
    </View>
  );
}

/**
 * Add or edit an expense, exactly like the website's form: what, how much, who paid;
 * an equal split unless you change it; date, category, repeating and several payers under "More options".
 * Returns the form body and the submit action so the screen can place the button.
 */
export function useExpenseForm({
  inlineError = true,
  groupId,
  currency,
  people,
  meId,
  expenseId = null,
  initial,
  approval = false,
  groupKind,
  onDone,
}: {
  groupId: string;
  currency: string;
  people: Person[];
  meId: string;
  expenseId?: string | null;
  initial?: ExpenseInitial;
  approval?: boolean;
  groupKind?: string;
  onDone: (go?: string) => void;
  /** Show errors at the end of the form (off when the screen shows them by its button). */
  inlineError?: boolean;
}) {
  const t = useTheme();
  const act = useAct();
  const today = todayISO();
  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  const allIds = people.map((p) => p.id);

  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [category, setCategory] = useState(initial?.category ?? "general");
  const [categoryTouched, setCategoryTouched] = useState(!!initial);
  const [date, setDate] = useState(initial?.date ?? today);
  const [repeat, setRepeat] = useState<"none" | Frequency>("none");
  const [multiPayer, setMultiPayer] = useState((initial?.payers.length ?? 1) > 1);
  const [payer, setPayer] = useState(initial?.payers[0]?.memberId ?? meId);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(Object.fromEntries((initial?.payers ?? []).map((p) => [p.memberId, p.amount])));
  const canRecord = recordsOnly(groupKind);
  const [mode, setMode] = useState<Mode>(() => {
    if (!canRecord) return initial?.splitType === "exact" ? "exact" : "equal";
    if (!initial) return "none";
    // Recorded, not split: everyone's part is exactly what they paid.
    const same = initial.splits.length === initial.payers.length && initial.payers.every((p) => initial.splits.some((s) => s.memberId === p.memberId && (initial.payers.length === 1 || toMinor(s.value) === toMinor(p.amount))));
    return same ? "none" : initial.splitType === "exact" ? "exact" : "equal";
  });
  const [included, setIncluded] = useState<Set<string>>(new Set(initial ? initial.splits.map((s) => s.memberId) : allIds));
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries((initial?.splits ?? []).map((s) => [s.memberId, s.value])));
  const [showSplit, setShowSplit] = useState(mode !== "none" && (mode !== "equal" || included.size !== allIds.length));
  const [showMore, setShowMore] = useState(multiPayer);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const total = toMinor(amount) ?? 0;
  const splitRows = useMemo(() => {
    if (mode === "none") return multiPayer ? people.filter((p) => (toMinor(payerAmounts[p.id] || "0") ?? 0) > 0).map((p) => ({ memberId: p.id, value: payerAmounts[p.id]! })) : [{ memberId: payer, value: "1" }];
    if (mode === "equal") return people.filter((p) => included.has(p.id)).map((p) => ({ memberId: p.id, value: "1" }));
    return people.filter((p) => (values[p.id] ?? "").trim() !== "" && Number(values[p.id]) !== 0).map((p) => ({ memberId: p.id, value: values[p.id] }));
  }, [mode, people, included, values, multiPayer, payer, payerAmounts]);
  const preview = useMemo(() => {
    if (mode === "none" || total <= 0 || splitRows.length === 0) return null;
    const entries = splitRows.map((r) => ({ memberId: r.memberId, value: mode === "exact" ? toMinor(r.value) ?? -1 : 1 }));
    return computeSplit(total, mode, entries);
  }, [total, splitRows, mode]);
  const shareOf = (id: string) => (preview?.ok ? preview.splits.find((s) => s.memberId === id)?.amount ?? 0 : null);
  const typedSum = mode === "exact" ? splitRows.reduce((a, r) => a + (toMinor(r.value) ?? 0), 0) : 0;
  const payerSum = people.reduce((a, p) => a + (toMinor(payerAmounts[p.id] || "0") ?? 0), 0);
  const nameOf = (id: string) => (id === meId ? "You" : people.find((p) => p.id === id)?.name ?? "Someone");
  const money = (n: number) => formatMoney(n, currency);

  async function submit() {
    setError(undefined);
    const payers = multiPayer
      ? people.filter((p) => (toMinor(payerAmounts[p.id] || "0") ?? 0) > 0).map((p) => ({ memberId: p.id, amount: payerAmounts[p.id] }))
      : [{ memberId: payer, amount }];
    if (multiPayer && payers.length === 0) return setError("Type how much each person paid.");
    if (splitRows.length === 0) return setError(mode === "equal" ? "Tick at least one person to split with." : "Type each person's amount.");
    setBusy(true);
    const res = await act("saveExpense", { args: [groupId, expenseId ?? ""], input: { description, amount, category, date, splitType: mode === "none" ? (multiPayer ? "exact" : "equal") : mode, payers, splits: splitRows, repeat } });
    setBusy(false);
    if (!res.ok) {
      tap(true);
      return setError(res.error ?? "Couldn't save. Try again.");
    }
    success();
    onDone(res.go);
  }

  const splitSummary =
    mode === "none"
      ? "Just record it"
      : mode === "equal"
      ? included.size === allIds.length
        ? `Equally between all ${allIds.length}`
        : `Equally between ${people.filter((p) => included.has(p.id)).map((p) => nameOf(p.id)).join(", ") || "nobody"}`
      : "Custom amounts";
  const eachShare = mode === "equal" && included.size > 0 && total > 0 ? shareOf([...included][0]) : null;
  const label = busy ? (approval ? "Sending…" : "Saving…") : approval ? "Send for approval" : expenseId ? "Save changes" : "Save expense";

  const body = (
    <View style={{ gap: 16 }}>
      <Card style={{ padding: 20, gap: 24 }}>
        <View>
          <Label>What was it for?</Label>
          <Field
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              if (!categoryTouched) setCategory(guessCategory(v) ?? "general");
            }}
            maxLength={120}
            autoFocus={!expenseId}
            autoComplete="off"
            placeholder="e.g. Groceries, electric bill, dinner"
            style={{ fontSize: 17 }}
          />
        </View>
        <View>
          <Label>How much?</Label>
          <Field prefix={symbol} big value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" style={{ fontFamily: fontFor("700"), fontVariant: ["tabular-nums"] }} />
        </View>
        {!multiPayer && (
          <View>
            <Label>Who paid?</Label>
            <ChoiceChips value={payer} onChange={setPayer} options={people.map((p) => ({ value: p.id, label: p.id === meId ? "You" : p.name }))} />
          </View>
        )}

        <View style={{ borderRadius: 16, backgroundColor: t.slate50, borderWidth: HAIR, borderColor: t.rule, paddingHorizontal: 16, paddingVertical: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={12} weight="500" color={t.slate500}>
                Split
              </T>
              <T size={15} weight="600" numberOfLines={1}>
                {splitSummary}
              </T>
              {mode === "none" && (
                <T size={14} color={t.slate600}>
                  Nobody owes anyone for it.
                </T>
              )}
              {eachShare !== null && eachShare > 0 && (
                <T size={14} color={t.slate600}>
                  {money(eachShare)} each
                </T>
              )}
            </View>
            <Pressable onPress={() => setShowSplit(!showSplit)} style={({ pressed }) => ({ borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: pressed ? t.sheet : "transparent" })}>
              <T size={14} weight="600" color={t.credit700}>
                {showSplit ? "Done" : "Change"}
              </T>
            </Pressable>
          </View>
          {showSplit && (
            <View style={{ marginTop: 12, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 12 }}>
              <Segmented
                size="sm"
                value={mode}
                onChange={setMode}
                options={[
                  ...(canRecord ? [{ value: "none" as const, label: "Don't split" }] : []),
                  { value: "equal", label: "Equally" },
                  { value: "exact", label: canRecord ? "Custom" : "Custom amounts" },
                ]}
              />
              <T size={12} color={t.slate500} style={{ marginTop: 8 }}>
                {mode === "none" ? "Counts in the reports and budget, and changes nobody's balance." : mode === "equal" ? "Untick anyone who wasn't part of this." : "Type how much of it each person should pay."}
              </T>
              <View style={{ marginTop: 4 }}>
                {(mode === "none" ? [] : people).map((p, i) => {
                  const share = shareOf(p.id);
                  const on = included.has(p.id);
                  return (
                    <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: i ? HAIR : 0, borderTopColor: t.rule }}>
                      {mode === "equal" ? (
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          onPress={() => {
                            const next = new Set(included);
                            if (on) next.delete(p.id);
                            else next.add(p.id);
                            setIncluded(next);
                          }}
                          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}
                        >
                          <Check on={on} size={20} />
                          <Avatar name={p.name} id={p.id} size="sm" />
                          <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                            {nameOf(p.id)}
                          </T>
                          <T size={14} color={t.slate500} num ls={0} style={{ width: 80, textAlign: "right" }}>
                            {share !== null && share > 0 ? money(share) : ""}
                          </T>
                        </Pressable>
                      ) : (
                        <>
                          <Avatar name={p.name} id={p.id} size="sm" />
                          <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                            {nameOf(p.id)}
                          </T>
                          <MiniAmount label={`Amount for ${p.name}`} value={values[p.id] ?? ""} onChange={(v) => setValues({ ...values, [p.id]: v })} />
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
              {mode === "exact" && <Remaining label="shared out" done={typedSum} target={total} format={money} />}
            </View>
          )}
        </View>
      </Card>

      <Card>
        <Pressable accessibilityState={{ expanded: showMore }} onPress={() => setShowMore(!showMore)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16 }}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="600">
              More options
            </T>
            {!showMore && (
              <T size={14} color={t.slate500}>
                {date === today ? "Today" : new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}, {CATEGORIES[category]?.icon} {CATEGORIES[category]?.label}
                {repeat !== "none" ? `, repeats ${repeat === "monthly" ? "monthly" : "weekly"}` : ""}
              </T>
            )}
          </View>
          <View style={{ transform: [{ rotate: showMore ? "90deg" : "0deg" }] }}>
            <Icon name="forward" size={18} color={t.slate400} />
          </View>
        </Pressable>
        {showMore && (
          <View style={{ borderTopWidth: HAIR, borderTopColor: t.rule, paddingHorizontal: 20, paddingBottom: 20, paddingTop: 16, gap: 16 }}>
            <View>
              <Label>Date</Label>
              <DateField value={date} onChange={setDate} />
            </View>
            <View>
              <Label>Category</Label>
              <Select
                title="Category"
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setCategoryTouched(true);
                }}
                options={Object.entries(CATEGORIES).map(([k, c]) => ({ value: k, label: `${c.icon}  ${c.label}` }))}
              />
            </View>
            {!expenseId && (
              <View>
                <Label>Repeat</Label>
                <Select
                  title="Repeat"
                  value={repeat}
                  onChange={setRepeat}
                  options={[
                    { value: "none", label: "No, just once" },
                    { value: "monthly", label: "Every month (rent, WiFi, bills)" },
                    { value: "weekly", label: "Every week" },
                  ]}
                />
                {repeat !== "none" && <RepeatHint date={date} frequency={repeat} />}
              </View>
            )}
            <View>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: multiPayer }} onPress={() => setMultiPayer(!multiPayer)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Check on={multiPayer} size={20} />
                <T size={15}>More than one person paid</T>
              </Pressable>
              {multiPayer && (
                <>
                  <View style={{ marginTop: 12, gap: 8 }}>
                    {people.map((p) => (
                      <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <Avatar name={p.name} id={p.id} size="sm" />
                        <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                          {nameOf(p.id)}
                        </T>
                        <MiniAmount width={128} label={`Amount paid by ${p.name}`} value={payerAmounts[p.id] ?? ""} onChange={(v) => setPayerAmounts({ ...payerAmounts, [p.id]: v })} />
                      </View>
                    ))}
                  </View>
                  <Remaining label="paid" done={payerSum} target={total} format={money} />
                </>
              )}
            </View>
          </View>
        )}
      </Card>
      {inlineError && <FormError error={error} />}
    </View>
  );

  return { body, submit, label, busy, error };
}
