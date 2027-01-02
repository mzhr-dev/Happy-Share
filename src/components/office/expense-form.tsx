"use client";

import { useState, useTransition } from "react";
import { saveExpense } from "@/app/actions/expenses";
import { saveBill } from "@/app/actions/office";
import { FormError } from "@/components/form-bits";
import { Avatar } from "@/components/ui";
import { CATEGORIES, guessCategory } from "@/lib/categories";
import { haptic } from "@/lib/haptics";
import { CURRENCIES, formatMoney, toMinor } from "@/lib/money";
import { staffParts, toPercent } from "@/lib/office";
import { describeSchedule, type Frequency } from "@/lib/schedule";

export type OfficeFormPerson = { id: string; name: string; earns: boolean };
export type OfficeExpenseStart = { description: string; amount: string; category: string; date: string; payerId: string; ownMoney: boolean; percent: number; members: string[]; repeat?: Frequency };

const chip = (on: boolean) => `rounded-full border px-4 py-2.5 text-[15px] font-semibold transition active:scale-95 ${on ? "border-credit-700 bg-credit-50 text-credit-800 ring-1 ring-credit-700" : "border-slate-300 bg-sheet text-slate-700 hover:border-credit-700"}`;
const REPEATS: { key: "none" | Frequency; label: string }[] = [
  { key: "none", label: "Just once" },
  { key: "daily", label: "Every day" },
  { key: "weekly", label: "Every week" },
  { key: "monthly", label: "Every month" },
];

/**
 * An office expense: what, how much, when, and how often. The office pays unless someone used their
 * own money, and staff can cover a percentage of it, which comes off their pay.
 * With `billId` it changes a repeating expense instead.
 */
export function OfficeExpenseForm({ groupId, currency, people, meId, manages, approval, expenseId = null, billId, start, repeat: firstRepeat = "none" }: {
  groupId: string;
  currency: string;
  people: OfficeFormPerson[];
  meId: string;
  manages: boolean;
  approval: boolean;
  expenseId?: string | null;
  billId?: string;
  start?: OfficeExpenseStart;
  repeat?: "none" | Frequency;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [description, setDescription] = useState(start?.description ?? "");
  const [amount, setAmount] = useState(start?.amount ?? "");
  const [category, setCategory] = useState(start?.category ?? "general");
  const [touched, setTouched] = useState(!!start);
  const [date, setDate] = useState(start?.date ?? today);
  const [repeat, setRepeat] = useState<"none" | Frequency>(start?.repeat ?? firstRepeat);
  const [payer, setPayer] = useState(start?.ownMoney ? start.payerId : ""); // "" = the office
  const [shared, setShared] = useState(!!start?.percent);
  const [percent, setPercent] = useState(start?.percent ? String(start.percent) : "50");
  const earners = people.filter((p) => p.earns);
  const [members, setMembers] = useState<Set<string>>(new Set(start?.percent ? start.members : (earners.length ? earners : people.filter((p) => p.id !== meId)).map((p) => p.id)));
  const [error, setError] = useState<string>();
  const [pending, go] = useTransition();

  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  const total = toMinor(amount) ?? 0;
  const pct = toPercent(percent);
  const ticked = people.filter((p) => members.has(p.id)).map((p) => p.id);
  const parts = shared && pct ? staffParts(total, pct, ticked) : [];
  const covered = parts.reduce((a, p) => a + p.amount, 0);
  const nameOf = (p: OfficeFormPerson) => (p.id === meId ? "You" : p.name);
  const money = (n: number) => formatMoney(n, currency);
  const day = new Date(`${date}T12:00:00Z`);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (shared && !pct) return setError("Enter how many percent staff cover, from 1 to 100.");
    if (shared && ticked.length === 0) return setError("Tick who covers the staff part.");
    const input = { description, amount, category, date, splitType: "equal" as const, payers: [{ memberId: payer || meId, amount }], splits: [], repeat, office: { ownMoney: !!payer, percent: shared ? pct! : 0, members: shared ? ticked : [] } };
    go(async () => {
      const r = billId ? await saveBill(groupId, billId, input) : await saveExpense(groupId, expenseId, input);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="o-what">What was it for?</label>
          <input id="o-what" className="field text-[17px]" required maxLength={120} autoComplete="off" autoFocus={!start} placeholder="e.g. Rent, printer paper, tea" value={description} onChange={(e) => { setDescription(e.target.value); if (!touched) setCategory(guessCategory(e.target.value) ?? "general"); }} />
        </div>
        <div>
          <label className="label" htmlFor="o-amount">How much?</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-500">{symbol}</span>
            <input id="o-amount" className={`field num py-3.5 text-2xl font-bold ${symbol.length <= 1 ? "pl-10" : symbol.length === 2 ? "pl-14" : "pl-[4.5rem]"}`} required inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 min-[370px]:grid-cols-2">
          <div>
            <label className="label" htmlFor="o-date">{billId ? "Next date" : repeat !== "none" ? "First date" : "Date"}</label>
            <input id="o-date" type="date" className="field" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="o-cat">Category</label>
            <select id="o-cat" className="field" value={category} onChange={(e) => { setCategory(e.target.value); setTouched(true); }}>
              {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.icon} {c.label}</option>)}
            </select>
          </div>
        </div>
        {!expenseId && manages && (
          <div>
            <label className="label" htmlFor="o-repeat">Does it repeat?</label>
            <select id="o-repeat" className="field" value={repeat} onChange={(e) => setRepeat(e.target.value as Frequency)}>
              {REPEATS.filter((r) => !billId || r.key !== "none").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
            {repeat !== "none" && !Number.isNaN(day.getTime()) && <p className="mt-2 text-sm text-slate-600">🔁 {describeSchedule(repeat, repeat === "monthly" ? day.getUTCDate() : null, day)}. It&apos;s written in the ledger by itself.</p>}
          </div>
        )}
      </div>

      <fieldset className="card p-5 sm:p-6">
        <legend className="sr-only">Who paid?</legend>
        <div className="label" aria-hidden="true">Who paid?</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!payer} className={chip(!payer)} onClick={() => { haptic(); setPayer(""); }}>🏢 The office</button>
          {people.filter((p) => manages || p.id === meId || p.id === payer).map((p) => (
            <button key={p.id} type="button" aria-pressed={payer === p.id} className={chip(payer === p.id)} onClick={() => { haptic(); setPayer(p.id); }}>{nameOf(p)}</button>
          ))}
        </div>
        {payer && <p className="mt-3 text-sm text-slate-600">{payer === meId ? "You used your" : "They used their"} own money. It&apos;s added to {payer === meId ? "your" : "their"} pay, so the office gives it back.</p>}
      </fieldset>

      {manages && (
        <div className="card p-5 sm:p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-0.5 h-5 w-5 accent-credit-700" checked={shared} onChange={(e) => setShared(e.target.checked)} />
            <span>
              <span className="block text-[15px] font-semibold">Staff cover part of it</span>
              <span className="text-sm text-slate-500">Their part comes off their pay.</span>
            </span>
          </label>
          {shared && (
            <div className="unfold mt-4 border-t border-rule pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {["10", "25", "50", "100"].map((v) => <button key={v} type="button" aria-pressed={percent === v} className={chip(percent === v)} onClick={() => { haptic(); setPercent(v); }}>{v}%</button>)}
                <span className="relative">
                  <input aria-label="Percent staff cover" className="field num w-24 pr-8 text-right" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">%</span>
                </span>
              </div>
              <ul className="mt-3 divide-y divide-rule">
                {people.map((p) => {
                  const part = parts.find((x) => x.memberId === p.id)?.amount;
                  return (
                    <li key={p.id}>
                      <label className="flex cursor-pointer items-center gap-3 py-2.5">
                        <input type="checkbox" className="h-5 w-5 accent-credit-700" checked={members.has(p.id)} onChange={(e) => { const n = new Set(members); if (e.target.checked) n.add(p.id); else n.delete(p.id); setMembers(n); }} />
                        <Avatar name={p.name} id={p.id} size="sm" />
                        <span className="flex-1 truncate text-[15px]">{nameOf(p)}</span>
                        {part ? <span className="num text-sm font-semibold">{money(part)}</span> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
              {total > 0 && covered > 0 && (
                <p className="mt-2 rounded-xl bg-credit-50 px-4 py-3 text-sm text-credit-900">
                  Staff cover <b>{money(covered)}</b>, the office pays <b>{money(total - covered)}</b>.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <FormError error={error} />
      <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-5 pt-6">
        <button type="submit" disabled={pending} className="btn-primary w-full py-4 text-[17px]">
          {pending ? (approval ? "Sending…" : "Saving…") : approval ? "Send for approval" : expenseId || billId ? "Save changes" : "Save expense"}
        </button>
      </div>
    </form>
  );
}
