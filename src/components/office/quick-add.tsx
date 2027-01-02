"use client";

import { useEffect, useState, useTransition } from "react";
import { saveExpense } from "@/app/actions/expenses";
import { FormError } from "@/components/form-bits";
import { categoryOf, guessCategory } from "@/lib/categories";
import { haptic } from "@/lib/haptics";
import { CURRENCIES } from "@/lib/money";

/** One line to write down what the office spent today, without leaving the ledger. */
export function QuickAdd({ groupId, meId, currency, approval }: { groupId: string; meId: string; currency: string; approval: boolean }) {
  const [what, setWhat] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        haptic();
        start(async () => {
          const d = new Date();
          const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const r = await saveExpense(groupId, null, { description: what, amount, category: guessCategory(what) ?? "general", date, splitType: "equal", payers: [{ memberId: meId, amount }], splits: [], repeat: "none", office: { ownMoney: false, percent: 0, members: [] } });
          if (r?.error) setError(r.error);
        });
      }}
      className="card p-3"
    >
      <div className="flex items-center gap-2">
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[22px] min-[400px]:flex" aria-hidden="true">{categoryOf(guessCategory(what) ?? "general").icon}</span>
        <input aria-label="What did the office buy today?" className="field min-w-0 flex-1" required maxLength={120} autoComplete="off" placeholder="Bought today" value={what} onChange={(e) => setWhat(e.target.value)} />
        <input aria-label={`Amount in ${currency}`} className="field num w-24 text-right sm:w-32" required inputMode="decimal" placeholder={CURRENCIES[currency]?.symbol ?? "0"} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button type="submit" disabled={pending || !ready} className="btn-primary h-11 shrink-0 px-4">{pending ? "…" : approval ? "Send" : "Add"}</button>
      </div>
      {error && <div className="mt-2"><FormError error={error} /></div>}
    </form>
  );
}
