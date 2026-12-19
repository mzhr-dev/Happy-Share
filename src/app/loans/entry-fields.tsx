"use client";

import { useState } from "react";
import { CURRENCIES } from "@/lib/money";

/** "I gave" / "I got" switch, amount, date and note: used when adding a person and when adding an amount. */
export function EntryFields({
  currency,
  name,
  initialType = "gave",
  optional = false,
}: {
  currency: string;
  name: string;
  initialType?: "gave" | "got";
  optional?: boolean;
}) {
  const [type, setType] = useState<"gave" | "got">(initialType);
  const who = name.trim().split(/\s+/)[0] || "them";
  const options = [
    { key: "gave", title: "You gave", hint: `You lent ${who} money, or paid back` },
    { key: "got", title: "You got", hint: `You borrowed from ${who}, or got paid back` },
  ] as const;
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Which way did the money go?" className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const on = type === o.key;
          const tone = o.key === "gave" ? "border-debit-700 bg-debit-50 text-debit-800" : "border-credit-700 bg-credit-50 text-credit-800";
          return (
            <label key={o.key} className={`cursor-pointer rounded-2xl border-2 px-3.5 py-3 transition ${on ? tone : "border-rule text-slate-600 hover:border-slate-300"}`}>
              <input type="radio" name="type" value={o.key} checked={on} onChange={() => setType(o.key)} className="sr-only" />
              <span className="flex items-center gap-1.5 font-semibold">
                <span aria-hidden="true">{o.key === "gave" ? "↑" : "↓"}</span>
                {o.title}
              </span>
              <span className="mt-0.5 block text-xs leading-snug opacity-80">{o.hint}</span>
            </label>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2">
        <div>
          <label className="label" htmlFor="amount">
            Amount ({CURRENCIES[currency]?.symbol ?? currency})
          </label>
          <input id="amount" name="amount" className="field num text-lg font-semibold" inputMode="decimal" required={!optional} placeholder="0" />
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" className="field" defaultValue={new Date().toISOString().slice(0, 10)} required />
        </div>
        {optional && <p className="col-span-2 -mt-1 text-xs text-slate-500">Leave the amount empty to only add the person for now.</p>}
      </div>
      <div>
        <label className="label" htmlFor="note">Note <span className="font-normal text-slate-500">(optional)</span></label>
        <input id="note" name="note" className="field" maxLength={120} placeholder="e.g. for the car repair" />
      </div>
    </div>
  );
}
