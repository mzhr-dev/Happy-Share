"use client";

import { useMemo, useState, useTransition } from "react";
import { saveExpense, type ExpenseInput } from "@/app/actions/expenses";
import { CATEGORIES } from "@/lib/categories";
import { formatMoney, toMinor } from "@/lib/money";
import { describeSchedule, nextOccurrence, type Frequency } from "@/lib/schedule";
import { computeSplit, type SplitType } from "@/lib/split";
import { FormError } from "./form-bits";
import { Avatar } from "./ui";

type Person = { id: string; name: string };

const SPLIT_LABELS: Record<SplitType, { title: string; hint: string }> = {
  equal: { title: "Equally", hint: "Everyone ticked pays the same." },
  exact: { title: "Exact amounts", hint: "Type how much each person owes." },
  percent: { title: "Percent", hint: "Type each person's percentage (must add up to 100)." },
  shares: { title: "Shares", hint: "e.g. 2 shares pays double of 1 share. Good for different room sizes or days stayed." },
};

export function ExpenseForm({
  groupId,
  currency,
  people,
  meId,
  expenseId = null,
  initial,
  fundLeft,
}: {
  groupId: string;
  currency: string;
  people: Person[];
  meId: string;
  expenseId?: string | null;
  initial?: ExpenseInput;
  fundLeft: number; // money left in the group fund, before this expense
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [category, setCategory] = useState(initial?.category ?? "general");
  const [date, setDate] = useState(initial?.date ?? today);
  const [fromFund, setFromFund] = useState(initial?.fromFund ?? false);
  const [multiPayer, setMultiPayer] = useState((initial?.payers.length ?? 1) > 1);
  const [payer, setPayer] = useState(initial?.payers[0]?.memberId ?? meId);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(
    Object.fromEntries((initial?.payers ?? []).map((p) => [p.memberId, p.amount])),
  );
  const [splitType, setSplitType] = useState<SplitType>(initial?.splitType ?? "equal");
  const [included, setIncluded] = useState<Set<string>>(
    new Set(initial ? initial.splits.map((s) => s.memberId) : people.map((p) => p.id)),
  );
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries((initial?.splits ?? []).map((s) => [s.memberId, s.value])),
  );
  const [repeat, setRepeat] = useState<"none" | Frequency>("none");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const total = toMinor(amount) ?? 0;

  // Who is part of this split, and what they typed
  const splitRows = useMemo(() => {
    if (splitType === "equal") return people.filter((p) => included.has(p.id)).map((p) => ({ memberId: p.id, value: "1" }));
    return people
      .filter((p) => (values[p.id] ?? "").trim() !== "" && Number(values[p.id]) !== 0)
      .map((p) => ({ memberId: p.id, value: values[p.id] }));
  }, [splitType, people, included, values]);

  // Live preview of each person's share
  const preview = useMemo(() => {
    if (total <= 0 || splitRows.length === 0) return null;
    const entries = splitRows.map((r) => ({
      memberId: r.memberId,
      value: splitType === "exact" ? toMinor(r.value) ?? -1 : Number(r.value),
    }));
    return computeSplit(total, splitType, entries);
  }, [total, splitRows, splitType]);
  const shareOf = (id: string) => (preview?.ok ? preview.splits.find((s) => s.memberId === id)?.amount ?? 0 : null);

  const typedSum =
    splitType === "exact"
      ? splitRows.reduce((a, r) => a + (toMinor(r.value) ?? 0), 0)
      : splitType === "percent"
        ? splitRows.reduce((a, r) => a + (Number(r.value) || 0), 0)
        : 0;
  const payerSum = people.reduce((a, p) => a + (toMinor(payerAmounts[p.id] || "0") ?? 0), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const payers = fromFund
      ? []
      : multiPayer
      ? people.filter((p) => (toMinor(payerAmounts[p.id] || "0") ?? 0) > 0).map((p) => ({ memberId: p.id, amount: payerAmounts[p.id] }))
      : [{ memberId: payer, amount }];
    if (!fromFund && multiPayer && payers.length === 0) return setError("Enter how much each payer paid.");
    startTransition(async () => {
      const res = await saveExpense(groupId, expenseId, { description, amount, category, date, splitType, payers, splits: splitRows, repeat, fromFund });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card space-y-4 p-5">
        <div>
          <label className="label" htmlFor="description">What was it for?</label>
          <input id="description" className="field" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={120} placeholder="e.g. Groceries, electricity bill, dinner" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="amount">Amount</label>
            <input id="amount" className="field num text-lg font-semibold" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required placeholder="0" />
          </div>
          <div>
            <label className="label" htmlFor="date">Date</label>
            <input id="date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select id="category" className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(CATEGORIES).map(([k, c]) => (
              <option key={k} value={k}>{c.icon} {c.label}</option>
            ))}
          </select>
        </div>
        {!expenseId && (
          <div>
            <label className="label" htmlFor="repeat">Repeat</label>
            <select id="repeat" className="field" value={repeat} onChange={(e) => setRepeat(e.target.value as "none" | Frequency)}>
              <option value="none">Doesn&apos;t repeat</option>
              <option value="monthly">Every month (rent, WiFi, bills)</option>
              <option value="weekly">Every week</option>
            </select>
            {repeat !== "none" && <RepeatHint date={date} frequency={repeat} />}
          </div>
        )}
      </div>

      {/* Who paid */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Who paid?</h2>
          {!fromFund && (
            <button type="button" className="text-sm font-semibold text-emerald-700" onClick={() => setMultiPayer(!multiPayer)}>
              {multiPayer ? "One person paid" : "More than one person paid"}
            </button>
          )}
        </div>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 text-sm font-semibold">
          {[false, true].map((f) => (
            <button
              key={String(f)}
              type="button"
              onClick={() => setFromFund(f)}
              className={`rounded-lg py-2 transition ${fromFund === f ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
            >
              {f ? "💰 Group fund" : "👤 A person"}
            </button>
          ))}
        </div>
        {fromFund ? (
          <FundNote left={fundLeft + (initial?.fromFund ? toMinor(initial.amount) ?? 0 : 0)} total={total} currency={currency} />
        ) : !multiPayer ? (
          <select className="field" value={payer} onChange={(e) => setPayer(e.target.value)} aria-label="Who paid">
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.id === meId ? `${p.name} (you)` : p.name}</option>
            ))}
          </select>
        ) : (
          <>
            <ul className="space-y-2">
              {people.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <Avatar name={p.name} id={p.id} size="sm" />
                  <span className="flex-1 truncate text-[15px]">{p.name}</span>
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

      {/* Split */}
      <div className="card p-5">
        <h2 className="mb-3 font-semibold">Split between</h2>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-100 p-1 text-xs font-semibold sm:text-sm">
          {(Object.keys(SPLIT_LABELS) as SplitType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSplitType(t)}
              className={`rounded-lg px-1 py-2 transition ${splitType === t ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
            >
              {SPLIT_LABELS[t].title}
            </button>
          ))}
        </div>
        <p className="mb-3 mt-2 text-xs text-stone-500">{SPLIT_LABELS[splitType].hint}</p>

        {splitType === "equal" && (
          <div className="mb-2 flex gap-3 text-sm">
            <button type="button" className="font-semibold text-emerald-700" onClick={() => setIncluded(new Set(people.map((p) => p.id)))}>Select all</button>
            <button type="button" className="font-semibold text-stone-500" onClick={() => setIncluded(new Set())}>Clear</button>
          </div>
        )}

        <ul className="divide-y divide-stone-100">
          {people.map((p) => {
            const share = shareOf(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                {splitType === "equal" ? (
                  <label className="flex flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-emerald-700"
                      checked={included.has(p.id)}
                      onChange={(e) => {
                        const next = new Set(included);
                        if (e.target.checked) next.add(p.id);
                        else next.delete(p.id);
                        setIncluded(next);
                      }}
                    />
                    <Avatar name={p.name} id={p.id} size="sm" />
                    <span className="truncate text-[15px]">{p.name}</span>
                  </label>
                ) : (
                  <>
                    <Avatar name={p.name} id={p.id} size="sm" />
                    <span className="flex-1 truncate text-[15px]">{p.name}</span>
                    <div className="relative">
                      <input
                        className="field num w-28 py-2 pr-8 text-right"
                        inputMode="decimal"
                        placeholder="0"
                        value={values[p.id] ?? ""}
                        onChange={(e) => setValues({ ...values, [p.id]: e.target.value })}
                        aria-label={`${SPLIT_LABELS[splitType].title} for ${p.name}`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                        {splitType === "percent" ? "%" : splitType === "shares" ? "×" : ""}
                      </span>
                    </div>
                  </>
                )}
                <span className="num w-24 text-right text-sm text-stone-500">
                  {share !== null && share > 0 ? formatMoney(share, currency) : ""}
                </span>
              </li>
            );
          })}
        </ul>
        {splitType === "exact" && <Remaining label="assigned" done={typedSum} target={total} format={(n) => formatMoney(n, currency)} />}
        {splitType === "percent" && <Remaining label="assigned" done={Math.round(typedSum * 100)} target={10000} format={(n) => `${n / 100}%`} />}
      </div>

      <FormError error={error} />
      <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-[#f5f3ee] via-[#f5f3ee] to-transparent px-4 pb-5 pt-6">
        <button type="submit" disabled={pending} className="btn-primary w-full py-3.5 text-base shadow-lg">
          {pending ? "Saving…" : expenseId ? "Save changes" : "Add expense"}
        </button>
      </div>
    </form>
  );
}

function Remaining({ label, done, target, format }: { label: string; done: number; target: number; format: (n: number) => string }) {
  if (target <= 0) return null;
  const left = target - done;
  return (
    <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${left === 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
      {left === 0
        ? `✓ All ${format(target)} ${label}`
        : left > 0
          ? `${format(done)} of ${format(target)} ${label} · ${format(left)} left`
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
    <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      🔁 {describeSchedule(frequency, day, d)}. Next one is added automatically on{" "}
      <strong>{next.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</strong>, with the
      same people and split. You can pause or stop it any time.
    </p>
  );
}

function FundNote({ left, total, currency }: { left: number; total: number; currency: string }) {
  const after = left - total;
  return (
    <p className={`rounded-lg px-3 py-2 text-sm ${after < 0 ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
      The fund has <strong>{formatMoney(Math.max(left, 0), currency)}</strong>.{" "}
      {total > 0 &&
        (after >= 0
          ? `${formatMoney(after, currency)} will be left.`
          : `That's ${formatMoney(-after, currency)} more than it has. Add money to the fund first, or it will show as short.`)}
      {total <= 0 && "Each person's share below comes out of their money in the fund."}
    </p>
  );
}
