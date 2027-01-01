"use client";

import { useActionState } from "react";
import { saveBudget } from "@/app/actions/budget";
import { FormError, SubmitButton } from "@/components/form-bits";
import { TOTAL } from "@/lib/budget";
import { CATEGORIES } from "@/lib/categories";
import { CURRENCIES } from "@/lib/money";

export function BudgetForm({ groupId, currency, values, open }: { groupId: string; currency: string; values: Record<string, string>; open: boolean }) {
  const [state, action] = useActionState(saveBudget.bind(null, groupId), undefined);
  return (
    <details className="card" open={open}>
      <summary className="disclosure cursor-pointer px-5 py-4 font-semibold">{open ? "Set the monthly budget" : "Change the budget"}</summary>
      <form action={action} className="space-y-4 border-t border-rule p-5">
        <div>
          <label className="label" htmlFor="b-total">Whole month ({CURRENCIES[currency]?.symbol ?? currency})</label>
          <input id="b-total" name={TOTAL} className="field num" inputMode="decimal" placeholder="No limit" defaultValue={values[TOTAL] ?? ""} />
          <p className="mt-1 text-xs text-slate-500">Leave empty to use what the categories below add up to.</p>
        </div>
        <ul className="divide-y divide-rule">
          {Object.entries(CATEGORIES).map(([k, c]) => (
            <li key={k} className="flex items-center gap-3 py-2">
              <label htmlFor={`b-${k}`} className="min-w-0 flex-1 truncate text-[15px]">{c.icon} {c.label}</label>
              <input id={`b-${k}`} name={k} className="field num w-32 py-2 text-right" inputMode="decimal" placeholder="No limit" defaultValue={values[k] ?? ""} />
            </li>
          ))}
        </ul>
        <FormError error={state?.error} />
        {state && !state.error && <p className="text-sm font-medium text-credit-700">Saved ✓</p>}
        <SubmitButton>Save budget</SubmitButton>
      </form>
    </details>
  );
}
