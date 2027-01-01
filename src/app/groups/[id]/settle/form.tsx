"use client";

import { useActionState, useState } from "react";
import { recordSettlement } from "@/app/actions/settlements";
import { FormError, SubmitButton } from "@/components/form-bits";
import { CURRENCIES } from "@/lib/money";

export function SettleForm({
  groupId,
  people,
  meId,
  currency,
  defaults,
  approval = false,
  ownOnly = false,
}: {
  groupId: string;
  people: { id: string; name: string }[];
  meId: string;
  currency: string;
  defaults: { from: string; to: string; amount: string };
  approval?: boolean;
  /** Members record only payments they made or received. */
  ownOnly?: boolean;
}) {
  const [state, action] = useActionState(recordSettlement.bind(null, groupId), undefined);
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const other = people.find((p) => p.id !== meId)?.id ?? "";
  // Picking someone else on one side puts you on the other.
  const pickFrom = (id: string) => {
    setFrom(id);
    if (ownOnly && id !== meId) setTo(meId);
    else if (id === to) setTo(id === meId ? other : meId);
  };
  const pickTo = (id: string) => {
    setTo(id);
    if (ownOnly && id !== meId) setFrom(meId);
    else if (id === from) setFrom(id === meId ? other : meId);
  };
  const label = (p: { id: string; name: string }) => (p.id === meId ? `${p.name} (you)` : p.name);
  return (
    <form action={action} className="card space-y-4 p-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <div>
          <label className="label" htmlFor="from">Who paid</label>
          <select id="from" name="from" className="field" value={from} onChange={(e) => pickFrom(e.target.value)}>
            {people.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
          </select>
        </div>
        <span className="pb-3 text-slate-400">→</span>
        <div>
          <label className="label" htmlFor="to">Who received</label>
          <select id="to" name="to" className="field" value={to} onChange={(e) => pickTo(e.target.value)}>
            {people.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2">
        <div>
          <label className="label" htmlFor="amount">Amount ({CURRENCIES[currency]?.symbol ?? currency})</label>
          <input id="amount" name="amount" className="field num text-lg font-semibold" inputMode="decimal" defaultValue={defaults.amount} required placeholder="0" />
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" className="field" defaultValue={new Date().toISOString().slice(0, 10)} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="note">Note <span className="font-normal text-slate-500">(optional)</span></label>
        <input id="note" name="note" className="field" maxLength={120} placeholder="e.g. bank transfer" />
      </div>
      <FormError error={state?.error} />
      <SubmitButton pendingText={approval ? "Sending…" : "Saving…"}>{approval ? "Send for approval" : "Save payment"}</SubmitButton>
    </form>
  );
}
