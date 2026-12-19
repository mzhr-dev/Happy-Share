"use client";

import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { useSwipe } from "@/lib/use-swipe";

type Tab = "expenses" | "balances";

/**
 * Phones: two tabs whose contents are already on the page, so switching is
 * instant (a white pill slides to the chosen tab). Desktop (lg): no tabs; the
 * page shows balances in its side column instead.
 */
export function GroupTabs({ initial, expenses, balances }: { initial: Tab; expenses: React.ReactNode; balances: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>(initial);
  const pick = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === "expenses") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };
  // Phones: swipe left for Balances, right for Expenses.
  const swipe = useSwipe({
    onLeft: () => tab === "expenses" && window.innerWidth < 1024 && (haptic(), pick("balances")),
    onRight: () => tab === "balances" && window.innerWidth < 1024 && (haptic(), pick("expenses")),
  });
  return (
    <>
      <div role="tablist" className="relative grid grid-cols-2 rounded-full bg-slate-100 p-1 text-[15px] font-semibold lg:hidden">
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-sheet shadow-[0_1px_3px_rgb(15_36_18/0.12)] dark:bg-slate-300 transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            tab === "balances" ? "translate-x-full" : ""
          }`}
        />
        {(["expenses", "balances"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => pick(t)}
            className={`relative z-[1] rounded-full py-2.5 transition-colors ${tab === t ? "text-ink" : "text-slate-500 hover:text-ink"}`}
          >
            {t === "expenses" ? "Expenses" : "Balances"}
          </button>
        ))}
      </div>
      <div className="mt-5 min-h-[50vh] lg:mt-0 lg:min-h-0" role="tabpanel" {...swipe}>
        <div className={tab === "expenses" ? "" : "hidden lg:block"}>{expenses}</div>
        <div className={tab === "balances" ? "unfold lg:hidden" : "hidden"}>{balances}</div>
      </div>
    </>
  );
}
