"use client";

import { useActionState, useEffect, useState } from "react";
import { addSalaryEntry } from "@/app/actions/salary";
import { FormError, SubmitButton } from "@/components/form-bits";
import { haptic } from "@/lib/haptics";
import { CURRENCIES } from "@/lib/money";
import { ASKABLE, ENTRY_KINDS, SALARY_KINDS, type SalaryKind } from "@/lib/salary";

const MANAGER_KINDS: SalaryKind[] = ["earning", "paid", ...ENTRY_KINDS.filter((k) => k !== "paid" && k !== "earning")];

/** Write down earnings, pay, give an advance, a bonus... Staff ask for an advance or for money they spent on the office. */
export function EntryForm({ groupId, memberId, month, currency, manages, left, name }: { groupId: string; memberId: string; month: string; currency: string; manages: boolean; left: string; name: string }) {
  const [state, action] = useActionState(addSalaryEntry.bind(null, groupId, memberId, month), undefined);
  const kinds = manages ? MANAGER_KINDS : ASKABLE;
  const [kind, setKind] = useState<SalaryKind>(kinds[0]!);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (state?.sent) {
      haptic(12);
      setAmount("");
      setNote("");
    }
  }, [state]);
  const today = new Date().toISOString().slice(0, 10);
  const info = SALARY_KINDS[kind];
  const title = manages ? `Add earnings or pay ${name}` : "Ask for money";
  const button = manages ? (kind === "paid" ? "Save payment" : `Save ${info.short.toLowerCase()}`) : "Send for approval";
  return (
    <form action={action} className="card space-y-4 p-5">
      <h2 className="section-title">{title}</h2>
      <input type="hidden" name="kind" value={kind} />
      <div role="radiogroup" aria-label="What is it?" className="flex flex-wrap gap-2">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => {
              haptic();
              setKind(k);
              if (manages) setAmount(k === "paid" ? left : amount === left ? "" : amount);
            }}
            className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${kind === k ? "border-credit-700 bg-credit-50 text-credit-800 ring-1 ring-credit-700" : "border-slate-300 text-slate-700 hover:border-credit-700"}`}
          >
            {SALARY_KINDS[k].icon} {manages ? SALARY_KINDS[k].short : k === "advance" ? "I need an advance" : "I spent for the office"}
          </button>
        ))}
      </div>
      <p className="text-[13px] text-slate-500">{info.hint}</p>
      <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-amount">Amount ({CURRENCIES[currency]?.symbol ?? currency})</label>
          <input id="s-amount" name="amount" className="field num" inputMode="decimal" required placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="s-date">Date</label>
          <input id="s-date" name="date" type="date" className="field" defaultValue={today} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="s-note">{kind === "earning" ? "What for?" : "Note"} <span className="font-normal text-slate-500">(optional)</span></label>
        <input id="s-note" name="note" className="field" maxLength={120} placeholder={kind === "earning" ? "e.g. Website for a client" : kind === "spent" ? "e.g. Printer paper" : "e.g. Bank transfer"} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <FormError error={state?.error} />
      {state?.sent && <p role="status" className="text-sm font-medium text-credit-700">Sent ✓ An admin or manager will review it.</p>}
      <SubmitButton pendingText={manages ? "Saving…" : "Sending…"}>{button}</SubmitButton>
    </form>
  );
}
