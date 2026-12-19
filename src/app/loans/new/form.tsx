"use client";

import { useActionState, useEffect, useState } from "react";
import { addLoanPerson } from "@/app/actions/loans";
import { FormError, SubmitButton } from "@/components/form-bits";
import { CURRENCIES, currencyForLocale } from "@/lib/money";
import { EntryFields } from "../entry-fields";

export function NewPersonForm() {
  const [state, action] = useActionState(addLoanPerson, undefined);
  const [currency, setCurrency] = useState("USD");
  const [name, setName] = useState("");
  useEffect(() => setCurrency(currencyForLocale(navigator.language)), []);
  return (
    <form action={action} className="card space-y-5 p-5">
      <div>
        <label className="label" htmlFor="name">Their name</label>
        <input id="name" name="name" className="field" required maxLength={60} placeholder="e.g. Sara" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <EntryFields currency={currency} name={name} optional />
      <details className="rounded-xl bg-paper px-4 py-3">
        <summary className="disclosure -my-2 cursor-pointer py-2 text-sm font-semibold text-slate-600">Currency: {CURRENCIES[currency]?.label}</summary>
        <select name="currency" className="field mt-3" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <option key={code} value={code}>{c.label}</option>
          ))}
        </select>
      </details>
      <FormError error={state?.error} />
      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </form>
  );
}
