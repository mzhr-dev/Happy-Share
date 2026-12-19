"use client";

import { useActionState } from "react";
import { createGroup } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";
import { CURRENCIES } from "@/lib/money";

export function CreateGroupForm() {
  const [state, action] = useActionState(createGroup, undefined);
  return (
    <form action={action} className="card space-y-5 p-5">
      <div>
        <label className="label" htmlFor="name">Name the group</label>
        <input id="name" name="name" className="field" required maxLength={60} placeholder="e.g. Room 12 Hostel, Murree Trip, Shop Partners" autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="others">Who else is in it? <span className="font-normal text-slate-500">(optional)</span></label>
        <textarea id="others" name="others" className="field min-h-28" placeholder={"One name per line, e.g.\nBilal\nChand"} />
        <p className="mt-1 text-xs text-slate-500">
          They don&apos;t need the app. You can also send them an invite link later.
        </p>
      </div>
      <details className="rounded-xl bg-paper px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-slate-600">Currency: Pakistani Rupee (Rs)</summary>
        <select id="currency" name="currency" className="field mt-3" defaultValue="PKR" aria-label="Currency">
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <option key={code} value={code}>{c.label}</option>
          ))}
        </select>
      </details>
      <FormError error={state?.error} />
      <SubmitButton pendingText="Creating…">Create group</SubmitButton>
    </form>
  );
}
