"use client";

import { useState } from "react";

type Tab = "expenses" | "balances";

/**
 * Two tabs whose contents are already on the page, so switching is instant.
 * The address bar is updated so a refresh or the back button keeps the tab.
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
  return (
    <>
      <div role="tablist" className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 text-[15px] font-semibold">
        {(["expenses", "balances"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => pick(t)}
            className={`rounded-lg py-2.5 transition ${tab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            {t === "expenses" ? "Expenses" : "Balances"}
          </button>
        ))}
      </div>
      <div className="mt-4" role="tabpanel">
        <div hidden={tab !== "expenses"}>{expenses}</div>
        <div hidden={tab !== "balances"}>{balances}</div>
      </div>
    </>
  );
}
