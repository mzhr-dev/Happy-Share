"use client";

import { useActionState, useEffect, useState } from "react";
import { createGroup } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";
import { KindPicker } from "@/components/kind-picker";
import { GROUP_KINDS, type GroupKind } from "@/lib/group-kinds";
import { IconPicker } from "@/components/icon-picker";
import { CURRENCIES, currencyForLocale } from "@/lib/money";

export function CreateGroupForm() {
  const [state, action] = useActionState(createGroup, undefined);
  const [kind, setKind] = useState<GroupKind>("split");
  const [currency, setCurrency] = useState("USD");
  // Start with the currency of the country the browser is set to.
  useEffect(() => setCurrency(currencyForLocale(navigator.language)), []);
  return (
    <form action={action} className="card space-y-5 p-5">
      <div>
        <span className="label">What is it for?</span>
        <KindPicker onPick={setKind} />
      </div>
      <div>
        <label className="label" htmlFor="name">Name the group</label>
        <input id="name" name="name" className="field" required maxLength={60} placeholder={GROUP_KINDS.find((k) => k.key === kind)?.names} />
      </div>
      <div>
        <span className="label">Pick an icon <span className="font-normal text-slate-500">(optional)</span></span>
        <IconPicker />
      </div>
      <div>
        <label className="label" htmlFor="others">Who else is in it? <span className="font-normal text-slate-500">(optional)</span></label>
        <textarea id="others" name="others" className="field min-h-28" placeholder={"One name per line, e.g.\nMaya\nLeo"} />
        <p className="mt-1 text-xs text-slate-500">
          They don&apos;t need the app. You can also send them an invite link later.
        </p>
      </div>
      <details className="rounded-xl bg-paper px-4 py-3">
        <summary className="disclosure -my-2 cursor-pointer py-2 text-sm font-semibold text-slate-600">Currency: {CURRENCIES[currency]?.label}</summary>
        <select id="currency" name="currency" className="field mt-3" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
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
