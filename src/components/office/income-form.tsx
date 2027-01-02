"use client";

import { useActionState, useState } from "react";
import { saveIncome } from "@/app/actions/office";
import { FormError, SubmitButton } from "@/components/form-bits";
import { CURRENCIES, formatMoney, toMinor } from "@/lib/money";
import { commissionOf, toPercent } from "@/lib/office";

type Person = { id: string; name: string; percent: number | null };

/** Money that came in, who brought it in, and the commission that earns them. */
export function IncomeForm({ groupId, incomeId = "", currency, people, meId, manages, start }: {
  groupId: string;
  incomeId?: string;
  currency: string;
  people: Person[];
  meId: string;
  manages: boolean;
  start?: { description: string; amount: string; date: string; memberId: string; percent: string };
}) {
  const [state, action] = useActionState(saveIncome.bind(null, groupId, incomeId), undefined);
  const own = (id: string) => String(people.find((p) => p.id === id)?.percent ?? "");
  const [v, setV] = useState(start ?? { description: "", amount: "", date: new Date().toISOString().slice(0, 10), memberId: manages ? "" : meId, percent: manages ? "" : own(meId) });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const earns = commissionOf(toMinor(v.amount) ?? 0, toPercent(v.percent));
  const who = people.find((p) => p.id === v.memberId);
  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  return (
    <form action={action} className="space-y-4">
      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="i-what">What came in?</label>
          <input id="i-what" name="description" className="field text-[17px]" required maxLength={120} autoComplete="off" autoFocus={!start} placeholder="e.g. Website for Green Café, shop sales" value={v.description} onChange={set("description")} />
        </div>
        <div className="grid grid-cols-1 gap-4 min-[370px]:grid-cols-2">
          <div>
            <label className="label" htmlFor="i-amount">How much? ({symbol})</label>
            <input id="i-amount" name="amount" className="field num text-xl font-bold" required inputMode="decimal" placeholder="0" value={v.amount} onChange={set("amount")} />
          </div>
          <div>
            <label className="label" htmlFor="i-date">Date</label>
            <input id="i-date" name="date" type="date" className="field" required value={v.date} onChange={set("date")} />
          </div>
        </div>
        {manages && (
          <div>
            <label className="label" htmlFor="i-who">Who brought it in? <span className="font-normal text-slate-500">(optional)</span></label>
            <select id="i-who" name="memberId" className="field" value={v.memberId} onChange={(e) => setV({ ...v, memberId: e.target.value, percent: own(e.target.value) })}>
              <option value="">Nobody in particular</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.id === meId ? `${p.name} (you)` : p.name}{p.percent != null ? `, ${p.percent}% commission` : ""}</option>)}
            </select>
          </div>
        )}
        {manages && v.memberId && (
          <div>
            <label className="label" htmlFor="i-pct">Their commission</label>
            <div className="flex items-center gap-3">
              <span className="relative">
                <input id="i-pct" name="percent" className="field num w-28 pr-9 text-right" inputMode="decimal" placeholder="0" value={v.percent} onChange={set("percent")} />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500">%</span>
              </span>
              <span className="text-[15px] text-slate-600">{earns > 0 ? <>adds <b className="text-ink">{formatMoney(earns, currency)}</b> to {who?.id === meId ? "your" : `${who?.name}'s`} pay</> : "no commission on this"}</span>
            </div>
          </div>
        )}
        {!manages && <p className="rounded-xl bg-credit-50 px-4 py-3 text-sm text-credit-900">{earns > 0 ? <>You earn {v.percent}%: <b>{formatMoney(earns, currency)}</b>, once an admin or manager approves it.</> : `An admin or manager approves it, then your ${v.percent}% commission is added to your pay.`}</p>}
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full py-4 text-[17px]" pendingText={manages ? "Saving…" : "Sending…"}>{!manages ? "Send for approval" : incomeId ? "Save changes" : "Save income"}</SubmitButton>
    </form>
  );
}
