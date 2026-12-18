"use client";

import { useActionState, useState } from "react";
import { addFundEntry } from "@/app/actions/fund";
import { FormError, SubmitButton } from "@/components/form-bits";
import { CURRENCIES } from "@/lib/money";

export function FundForm({
  groupId,
  people,
  meId,
  currency,
  dir,
  suggest,
}: {
  groupId: string;
  people: { id: string; name: string }[];
  meId: string;
  currency: string;
  dir: "in" | "out";
  suggest: Record<string, { in: string; out: string }>; // amount to pre-fill per person
}) {
  const [state, action] = useActionState(addFundEntry.bind(null, groupId), undefined);
  const [direction, setDirection] = useState(dir);
  const [memberId, setMemberId] = useState(meId);
  const [amount, setAmount] = useState(suggest[meId]?.[dir] ?? "");
  const pick = (id: string, d = direction) => {
    setMemberId(id);
    setAmount(suggest[id]?.[d] ?? "");
  };
  return (
    <form action={action} className="card space-y-4 p-5">
      <input type="hidden" name="direction" value={direction} />
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {(["in", "out"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setDirection(d);
              pick(memberId, d);
            }}
            className={`rounded-lg py-2 transition ${direction === d ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {d === "in" ? "📥 Add money" : "📤 Take money out"}
          </button>
        ))}
      </div>
      <p className="-mt-1 text-xs text-slate-500">
        {direction === "in"
          ? "Record money someone handed in to the fund."
          : "Record money given back from the fund to someone, e.g. when they leave or the fund is closed."}
      </p>
      <div>
        <label className="label" htmlFor="memberId">{direction === "in" ? "Who put money in" : "Who got money back"}</label>
        <select id="memberId" name="memberId" className="field" value={memberId} onChange={(e) => pick(e.target.value)}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.id === meId ? `${p.name} (you)` : p.name}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">Amount ({CURRENCIES[currency]?.symbol ?? currency})</label>
          <input id="amount" name="amount" className="field num text-lg font-semibold" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="0" />
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" className="field" defaultValue={new Date().toISOString().slice(0, 10)} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="note">Note <span className="font-normal text-slate-500">(optional)</span></label>
        <input id="note" name="note" className="field" maxLength={120} placeholder="e.g. December share, by JazzCash" />
      </div>
      <FormError error={state?.error} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}
