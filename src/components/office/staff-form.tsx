"use client";

import { useActionState, useState } from "react";
import { saveStaff } from "@/app/actions/office";
import { FormError, SubmitButton } from "@/components/form-bits";
import { haptic } from "@/lib/haptics";
import { CURRENCIES } from "@/lib/money";
import { PAY_TYPES, type PayType } from "@/lib/office";
import { monthLabel, shiftMonth } from "@/lib/report";

/** Someone who works here: name, job and how they're paid. */
export function StaffForm({ groupId, memberId = "", currency, thisMonth, start }: { groupId: string; memberId?: string; currency: string; thisMonth: string; start?: { name: string; job: string; pay: PayType; salary: string; commission: string } }) {
  const [state, action] = useActionState(saveStaff.bind(null, groupId, memberId), undefined);
  const [v, setV] = useState(start ?? { name: "", job: "", pay: "salary" as PayType, salary: "", commission: "" });
  const [from, setFrom] = useState(thisMonth);
  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  const salary = v.pay === "salary" || v.pay === "both";
  const commission = v.pay === "commission" || v.pay === "both";
  return (
    <form action={action} className="space-y-4">
      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="p-name">Name</label>
          <input id="p-name" name="name" className="field text-[17px]" required maxLength={60} autoComplete="off" autoFocus={!memberId} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="p-job">Job <span className="font-normal text-slate-500">(optional)</span></label>
          <input id="p-job" name="job" className="field" maxLength={60} placeholder="e.g. Sales, designer, driver" value={v.job} onChange={(e) => setV({ ...v, job: e.target.value })} />
        </div>
      </div>
      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <span className="label" id="p-pay">How are they paid?</span>
          <input type="hidden" name="pay" value={v.pay} />
          <div role="radiogroup" aria-labelledby="p-pay" className="grid grid-cols-2 gap-2">
            {PAY_TYPES.map((t) => (
              <button key={t.key} type="button" role="radio" aria-checked={v.pay === t.key} onClick={() => { haptic(); setV({ ...v, pay: t.key }); }} className={`rounded-2xl border px-3.5 py-3 text-left text-[15px] font-semibold transition active:scale-[0.98] ${v.pay === t.key ? "border-credit-700 bg-credit-50 text-credit-800 ring-1 ring-credit-700" : "border-slate-300 hover:border-credit-700"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-slate-500">{PAY_TYPES.find((t) => t.key === v.pay)?.hint}</p>
        </div>
        {salary && (
          <div>
            <label className="label" htmlFor="p-salary">Salary a month ({symbol})</label>
            <input id="p-salary" name="salary" className="field num text-xl font-bold" required inputMode="decimal" placeholder="0" value={v.salary} onChange={(e) => setV({ ...v, salary: e.target.value })} />
          </div>
        )}
        {commission && (
          <div>
            <label className="label" htmlFor="p-com">Commission on income they bring in</label>
            <span className="relative inline-block">
              <input id="p-com" name="commission" className="field num w-32 pr-9 text-right text-xl font-bold" required inputMode="decimal" placeholder="0" value={v.commission} onChange={(e) => setV({ ...v, commission: e.target.value })} />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500">%</span>
            </span>
            {memberId && <p className="mt-2 text-sm text-slate-500">Counts for income you add from now on.</p>}
          </div>
        )}
        {salary ? (
          <div>
            <label className="label" htmlFor="p-from">{memberId ? "Salary counts from" : "Since when?"}</label>
            <select id="p-from" name="from" className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
              {Array.from({ length: 13 }, (_, i) => shiftMonth(thisMonth, -i)).map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>
        ) : <input type="hidden" name="from" value={thisMonth} />}
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full py-4 text-[17px]">{memberId ? "Save changes" : "Add to staff"}</SubmitButton>
    </form>
  );
}
