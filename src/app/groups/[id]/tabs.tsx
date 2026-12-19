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
  const [drag, setDrag] = useState(0);
  const [settling, setSettling] = useState(false);
  const [moved, setMoved] = useState(false); // only slide after the first switch, not on page load
  const pick = (t: Tab) => {
    setTab(t);
    setMoved(true);
    const url = new URL(window.location.href);
    if (t === "expenses") url.searchParams.delete("tab");
    else url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };
  // Phones: swipe left for Balances, right for Expenses. The list follows the finger.
  const phone = () => window.innerWidth < 1024;
  const swipe = useSwipe({
    onLeft: tab === "expenses" ? () => phone() && (haptic(), pick("balances")) : undefined,
    onRight: tab === "balances" ? () => phone() && (haptic(), pick("expenses")) : undefined,
    onDrag: (dx, switched) => {
      if (!phone()) return;
      if (dx === null) {
        setSettling(!switched);
        setDrag(0);
        return;
      }
      setSettling(false);
      const allowed = (dx < 0 && tab === "expenses") || (dx > 0 && tab === "balances");
      setDrag(allowed ? dx * 0.4 : dx * 0.1);
    },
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
      <div className="mt-5 min-h-[50vh] touch-pan-y lg:mt-0 lg:min-h-0" role="tabpanel" {...swipe}>
        <div
          style={{
            transform: drag ? `translate3d(${drag}px,0,0)` : undefined,
            opacity: drag ? 1 - Math.min(Math.abs(drag) / 320, 0.3) : undefined,
            transition: settling ? "transform 220ms var(--ease-out-soft), opacity 220ms var(--ease-out-soft)" : "none",
          }}
        >
          <div className={tab === "expenses" ? (moved ? "tab-in-left" : "") : "hidden lg:block"}>{expenses}</div>
          <div className={tab === "balances" ? (moved ? "tab-in-right lg:hidden" : "lg:hidden") : "hidden"}>{balances}</div>
        </div>
      </div>
    </>
  );
}
