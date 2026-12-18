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
        <label className="label" htmlFor="name">Group name</label>
        <input id="name" name="name" className="field" required maxLength={60} placeholder="e.g. Room 12 Hostel, Murree Trip, Shop Partners" autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="currency">Currency</label>
        <select id="currency" name="currency" className="field" defaultValue="PKR">
          {Object.entries(CURRENCIES).map(([code, c]) => (
            <option key={code} value={code}>{c.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="others">Other people in the group <span className="font-normal text-slate-500">(optional)</span></label>
        <textarea id="others" name="others" className="field min-h-28" placeholder={"One name per line, e.g.\nBilal\nChand"} />
        <p className="mt-1 text-xs text-slate-500">
          They don&apos;t need an account. You can also invite them with a link later, and they can pick their name when they join.
        </p>
      </div>
      <FormError error={state?.error} />
      <SubmitButton pendingText="Creating…">Create group</SubmitButton>
    </form>
  );
}
