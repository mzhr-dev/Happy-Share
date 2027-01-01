"use client";

import { useMemo, useState, useTransition } from "react";
import { saveExpense, type ExpenseInput } from "@/app/actions/expenses";
import { CATEGORIES, guessCategory } from "@/lib/categories";
import { recordsOnly } from "@/lib/group-kinds";
import { CURRENCIES, formatMoney, toMinor } from "@/lib/money";
import { describeSchedule, nextOccurrence, type Frequency } from "@/lib/schedule";
import { computeSplit } from "@/lib/split";
import { FormError } from "./form-bits";
import { Avatar } from "./ui";

type Person = { id: string; name: string };
/** "Don't split" (just record it, for offices and homes), "Equally" or "Custom amounts". */
type Mode = "none" | "equal" | "exact";
const MODES: Record<Mode, string> = { none: "Don't split", equal: "Equally", exact: "Custom amounts" };

/**
 * Add or edit an expense. The common case needs three things: what, how much,
 * who paid. Everyone is in an equal split unless you change it; date,
 * category, repeating and several payers are under "More options".
 * (Older expenses saved as percent or shares are opened as custom amounts.)
 */
export function ExpenseForm({
  groupId,
  currency,
  people,
  meId,
  expenseId = null,
  initial,
  approval = false,
  groupKind = "split",
}: {
  groupId: string;
  currency: string;
  people: Person[];
  meId: string;
  expenseId?: string | null;
  initial?: ExpenseInput;
  groupKind?: string;
  approval?: boolean; // a member in a group that approves changes: this sends a request
}) {
  const today = new Date().toISOString().slice(0, 10);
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
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    Object.fromEntries((initial?.payers ?? []).map((p) => [p.memberId, p.amount])),
  );

  const canRecord = recordsOnly(groupKind);
  const [mode, setMode] = useState<Mode>(() => {
    if (!canRecord) return initial?.splitType === "exact" ? "exact" : "equal";
    if (!initial) return "none";
    // Recorded, not split: everyone's part is exactly what they paid.
    const same = initial.splits.length === initial.payers.length && initial.payers.every((p) => initial.splits.some((s) => s.memberId === p.memberId && (initial.payers.length === 1 || toMinor(s.value) === toMinor(p.amount))));
    return same ? "none" : initial.splitType === "exact" ? "exact" : "equal";
  });
  const [included, setIncluded] = useState<Set<string>>(new Set(initial ? initial.splits.map((s) => s.memberId) : allIds));
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries((initial?.splits ?? []).map((s) => [s.memberId, s.value])),
  );

  const notDefaultSplit = mode !== "none" && (mode !== "equal" || included.size !== allIds.length);
  const [showSplit, setShowSplit] = useState(notDefaultSplit);
  const [showMore, setShowMore] = useState(multiPayer);

  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const total = toMinor(amount) ?? 0;

  const splitRows = useMemo(() => {
    if (mode === "none") return multiPayer ? people.filter((p) => (toMinor(payerAmounts[p.id] || "0") ?? 0) > 0).map((p) => ({ memberId: p.id, value: payerAmounts[p.id]! })) : [{ memberId: payer, value: "1" }];
    if (mode === "equal") return people.filter((p) => included.has(p.id)).map((p) => ({ memberId: p.id, value: "1" }));
    return people
      .filter((p) => (values[p.id] ?? "").trim() !== "" && Number(values[p.id]) !== 0)
      .map((p) => ({ memberId: p.id, value: values[p.id] }));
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

  function onDescription(v: string) {
    setDescription(v);
    if (!categoryTouched) setCategory(guessCategory(v) ?? "general");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const payers = multiPayer
      ? people.filter((p) => (toMinor(payerAmounts[p.id] || "0") ?? 0) > 0).map((p) => ({ memberId: p.id, amount: payerAmounts[p.id] }))
      : [{ memberId: payer, amount }];
    if (multiPayer && payers.length === 0) return setError("Type how much each person paid.");
    if (splitRows.length === 0) return setError(mode === "equal" ? "Tick at least one person to split with." : "Type each person's amount.");
    startTransition(async () => {
      const res = await saveExpense(groupId, expenseId, { description, amount, category, date, splitType: mode === "none" ? (multiPayer ? "exact" : "equal") : mode, payers, splits: splitRows, repeat });
      if (res?.error) setError(res.error);
    });
  }

  // The one-line summary of the split, shown while the details are closed.
  const splitSummary =
    mode === "none"
      ? "Just record it"
      : mode === "equal"
      ? included.size === allIds.length
        ? `Equally between all ${allIds.length}`
        : `Equally between ${people.filter((p) => included.has(p.id)).map((p) => nameOf(p.id)).join(", ") || "nobody"}`
      : "Custom amounts";
  const eachShare = mode === "equal" && included.size > 0 && total > 0 ? shareOf([...included][0]) : null;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card space-y-6 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="description">What was it for?</label>
          <input
            id="description"
            className="field text-[17px]"
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            required
            maxLength={120}
            autoFocus={!expenseId}
            autoComplete="off"
            placeholder="e.g. Groceries, electric bill, dinner"
          />
        </div>

        <div>
          <label className="label" htmlFor="amount">How much?</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-500">{symbol}</span>
            <input
              id="amount"
              className={`field num py-3.5 text-2xl font-bold ${symbol.length <= 1 ? "pl-10" : symbol.length === 2 ? "pl-14" : "pl-[4.5rem]"}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              required
              placeholder="0"
            />
          </div>
        </div>

        {!multiPayer && (
          <fieldset>
            <legend className="label">Who paid?</legend>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPayer(p.id)}
                  aria-pressed={payer === p.id}
                  className={`rounded-full border px-4 py-2.5 text-[15px] font-semibold transition active:scale-95 ${
                    payer === p.id ? "border-credit-700 bg-credit-50 text-credit-800 ring-1 ring-credit-700" : "border-slate-300 bg-sheet text-slate-700 hover:border-credit-700"
                  }`}
                >
                  {p.id === meId ? "You" : p.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {/* Split: a summary line; tap to change */}
        <div className="rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-rule">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">Split</div>
              <div className="truncate text-[15px] font-semibold">{splitSummary}</div>
              {mode === "none" && <div className="text-sm text-slate-600">Nobody owes anyone for it.</div>}
              {eachShare !== null && eachShare > 0 && (
                <div className="text-sm text-slate-600">
                  <span className="num">{formatMoney(eachShare, currency)}</span> each
                </div>
              )}
            </div>
            <button type="button" className="shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold text-credit-700 transition hover:bg-sheet active:scale-95" onClick={() => setShowSplit(!showSplit)}>
              {showSplit ? "Done" : "Change"}
            </button>
          </div>

          {showSplit && (
            <div className="unfold mt-3 border-t border-rule pt-3">
              <div className={`grid ${canRecord ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-full bg-slate-200/70 p-1 text-sm font-semibold`}>
                {((canRecord ? ["none", "equal", "exact"] : ["equal", "exact"]) as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-full py-2 transition ${mode === m ? "bg-sheet text-ink shadow-sm dark:bg-slate-300" : "text-slate-600"}`}
                  >
                    {MODES[m]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {mode === "none" ? "Counts in the reports and budget, and changes nobody's balance." : mode === "equal" ? "Untick anyone who wasn't part of this." : "Type how much of it each person should pay."}
              </p>
              {mode !== "none" && <ul className="mt-1 divide-y divide-rule">
                {people.map((p) => {
                  const share = shareOf(p.id);
                  return (
                    <li key={p.id} className="flex items-center gap-3 py-2.5">
                      {mode === "equal" ? (
                        <label className="flex flex-1 cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            className="h-5 w-5 accent-credit-700"
                            checked={included.has(p.id)}
                            onChange={(e) => {
                              const next = new Set(included);
                              if (e.target.checked) next.add(p.id);
                              else next.delete(p.id);
                              setIncluded(next);
                            }}
                          />
                          <Avatar name={p.name} id={p.id} size="sm" />
                          <span className="truncate text-[15px]">{nameOf(p.id)}</span>
                        </label>
                      ) : (
                        <>
                          <Avatar name={p.name} id={p.id} size="sm" />
                          <span className="flex-1 truncate text-[15px]">{nameOf(p.id)}</span>
                          <input
                            className="field num w-28 py-2 text-right"
                            inputMode="decimal"
                            placeholder="0"
                            value={values[p.id] ?? ""}
                            onChange={(e) => setValues({ ...values, [p.id]: e.target.value })}
                            aria-label={`Amount for ${p.name}`}
                          />
                        </>
                      )}
                      {mode === "equal" && (
                        <span className="num w-20 text-right text-sm text-slate-500">{share !== null && share > 0 ? formatMoney(share, currency) : ""}</span>
                      )}
                    </li>
                  );
                })}
              </ul>}
              {mode === "exact" && <Remaining label="shared out" done={typedSum} target={total} format={(n) => formatMoney(n, currency)} />}
            </div>
          )}
        </div>
      </div>

      {/* Less common things */}
      <div className="card">
        <button type="button" onClick={() => setShowMore(!showMore)} className="flex w-full items-center justify-between px-5 py-4 text-left" aria-expanded={showMore}>
          <span>
            <span className="block font-semibold">More options</span>
            {!showMore && (
              <span className="text-sm text-slate-500">
                {date === today ? "Today" : new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })},{" "}
                {CATEGORIES[category]?.icon} {CATEGORIES[category]?.label}
                {repeat !== "none" ? `, repeats ${repeat === "monthly" ? "monthly" : "weekly"}` : ""}
              </span>
            )}
          </span>
          <span className={`text-slate-400 transition ${showMore ? "rotate-90" : ""}`} aria-hidden="true">›</span>
        </button>
        {showMore && (
          <div className="unfold space-y-4 border-t border-rule px-5 pb-5 pt-4">
            <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2">
              <div>
                <label className="label" htmlFor="date">Date</label>
                <input id="date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div>
                <label className="label" htmlFor="category">Category</label>
                <select
                  id="category"
                  className="field"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setCategoryTouched(true);
                  }}
                >
                  {Object.entries(CATEGORIES).map(([k, c]) => (
                    <option key={k} value={k}>{c.icon} {c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {!expenseId && (
              <div>
                <label className="label" htmlFor="repeat">Repeat</label>
                <select id="repeat" className="field" value={repeat} onChange={(e) => setRepeat(e.target.value as "none" | Frequency)}>
                  <option value="none">No, just once</option>
                  <option value="monthly">Every month (rent, WiFi, bills)</option>
                  <option value="weekly">Every week</option>
                </select>
                {repeat !== "none" && <RepeatHint date={date} frequency={repeat} />}
              </div>
            )}

            <div>
              <label className="flex cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" className="h-5 w-5 accent-credit-700" checked={multiPayer} onChange={(e) => setMultiPayer(e.target.checked)} />
                More than one person paid
              </label>
              {multiPayer && (
                <>
                  <ul className="mt-3 space-y-2">
                    {people.map((p) => (
                      <li key={p.id} className="flex items-center gap-3">
                        <Avatar name={p.name} id={p.id} size="sm" />
                        <span className="flex-1 truncate text-[15px]">{nameOf(p.id)}</span>
                        <input
                          className="field num w-32 py-2 text-right"
                          inputMode="decimal"
                          placeholder="0"
                          value={payerAmounts[p.id] ?? ""}
                          onChange={(e) => setPayerAmounts({ ...payerAmounts, [p.id]: e.target.value })}
                          aria-label={`Amount paid by ${p.name}`}
                        />
                      </li>
                    ))}
                  </ul>
                  <Remaining label="paid" done={payerSum} target={total} format={(n) => formatMoney(n, currency)} />
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <FormError error={error} />
      <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-5 pt-6">
        <button type="submit" disabled={pending} className="btn-primary w-full py-4 text-[17px] shadow-[0_8px_24px_rgb(16_138_0/0.3)]">
          {pending ? (approval ? "Sending…" : "Saving…") : approval ? "Send for approval" : expenseId ? "Save changes" : "Save expense"}
        </button>
      </div>
    </form>
  );
}

function Remaining({ label, done, target, format }: { label: string; done: number; target: number; format: (n: number) => string }) {
  if (target <= 0) return null;
  const left = target - done;
  return (
    <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${left === 0 ? "bg-credit-50 text-credit-800" : "bg-amber-50 text-amber-900"}`}>
      {left === 0
        ? `✓ All ${format(target)} ${label}`
        : left > 0
          ? `${format(done)} of ${format(target)} ${label}, ${format(left)} left`
          : `${format(-left)} too much (${format(done)} of ${format(target)})`}
    </p>
  );
}

function RepeatHint({ date, frequency }: { date: string; frequency: Frequency }) {
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const day = frequency === "monthly" ? d.getUTCDate() : null;
  const next = nextOccurrence(d, frequency, day);
  return (
    <p className="mt-2 rounded-lg bg-credit-50 px-3 py-2 text-sm text-credit-900">
      🔁 {describeSchedule(frequency, day, d)}. The next one is added by itself on{" "}
      <strong>{next.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</strong>, with the same people and
      split. You can pause it any time.
    </p>
  );
}
