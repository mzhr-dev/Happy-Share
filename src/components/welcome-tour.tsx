"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishTour } from "@/app/actions/onboarding";
import { SampleDataButton } from "@/components/sample-data-button";
import { Avatar } from "@/components/ui";
import { currencyForLocale, formatMoney } from "@/lib/money";
import { TOUR, tourAmounts } from "@/lib/tour";

/**
 * The first-time welcome tour: four short screens that walk through one real example
 * (groceries for three), from making a group to settling up. Shown once after signing up;
 * "How Paynest works" on the home page opens it again.
 */
export function WelcomeTour({ startOpen }: { startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState("USD");
  const touchX = useRef<number | null>(null);
  useEffect(() => setCurrency(currencyForLocale(navigator.language)), []);

  // Anyone can open it again from the home page.
  useEffect(() => {
    const show = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener("paynest:tour", show);
    return () => window.removeEventListener("paynest:tour", show);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (startOpen) void finishTour();
  }, [startOpen]);

  const last = step === TOUR.length - 1;
  const next = useCallback(() => setStep((s) => Math.min(s + 1, TOUR.length - 1)), []);
  const back = useCallback(() => setStep((s) => Math.max(s - 1, 0)), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, next, back]);

  if (!open) return null;
  const s = TOUR[step]!;
  const money = tourAmounts(currency);
  const fmt = (n: number) => formatMoney(n, currency);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="How Paynest works">
      <div className="fade-in absolute inset-0 bg-black/55" onClick={close} aria-hidden="true" />
      <div
        className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-t-3xl bg-sheet pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-3xl"
        onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          const x0 = touchX.current;
          const x1 = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (x0 == null || x1 == null || Math.abs(x1 - x0) < 50) return;
          if (x1 < x0) next();
          else back();
        }}
      >
        <div className="flex items-center gap-3 px-5 pb-3 pt-4">
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {TOUR.map((t, i) => (
              <span key={t.key} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-credit-600" : "bg-slate-200"}`} />
            ))}
          </div>
          <button type="button" onClick={close} className="rounded-full px-2 py-1 text-sm font-semibold text-slate-500 hover:text-ink">
            {last ? "Close" : "Skip"}
          </button>
        </div>

        <div className="mx-5 flex h-56 items-center justify-center overflow-hidden rounded-3xl bg-paper px-6">
          <div key={s.key} className="pop-in w-full max-w-[17rem]">
            <Picture step={s.key} fmt={fmt} total={money.total} share={money.share} />
          </div>
        </div>

        <div className="px-6 pb-2 pt-6">
          <p className="text-sm text-slate-500">
            Step {step + 1} of {TOUR.length}
          </p>
          <h2 className="mt-1 text-[24px] font-semibold leading-tight tracking-tight">{s.title}</h2>
          <p className="mt-2 min-h-[4.5rem] text-[15px] leading-relaxed text-slate-600">{s.body}</p>
        </div>

        <div className="px-5 pb-5 pt-3">
          {last ? (
            <div className="space-y-2.5">
              <Link href="/groups/new" onClick={close} className="btn-primary w-full py-3 text-[16px]">
                Make my first group
              </Link>
              <div onClickCapture={() => startOpen && void finishTour()}>
                <SampleDataButton className="btn-secondary w-full py-3 text-[16px]" label="Look around with sample groups" />
              </div>
              <button type="button" onClick={back} className="w-full py-2 text-sm font-semibold text-slate-500 hover:text-ink">
                Back
              </button>
            </div>
          ) : (
            <div className="flex gap-2.5">
              {step > 0 && (
                <button type="button" onClick={back} className="btn-secondary flex-1 py-3 text-[16px]">
                  Back
                </button>
              )}
              <button type="button" onClick={next} className="btn-primary flex-[2] py-3 text-[16px]">
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Opens the tour again (on the home page, under the groups). */
export function TourLink() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("paynest:tour"))} className="hover:text-ink">
      How Paynest works
    </button>
  );
}

/** One small picture per step, all about the same bill. */
function Picture({ step, fmt, total, share }: { step: (typeof TOUR)[number]["key"]; fmt: (n: number) => string; total: number; share: number }) {
  const card = "rounded-2xl border border-rule bg-sheet p-3.5 shadow-[0_6px_20px_rgb(15_36_18/0.06)]";
  if (step === "group")
    return (
      <div className="space-y-2.5">
        <div className={`${card} flex items-center gap-3`}>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-credit-50 text-2xl">🏠</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Flat 4B</p>
            <p className="text-xs text-slate-500">3 people</p>
          </div>
        </div>
        <div className="flex items-center gap-2 pl-1">
          {["You", "Maya", "Leo"].map((n) => (
            <span key={n} className="flex items-center gap-1.5 rounded-full border border-rule bg-sheet py-1 pl-1 pr-2.5 text-xs font-semibold">
              <Avatar name={n} id={n} size="sm" />
              {n}
            </span>
          ))}
        </div>
      </div>
    );
  if (step === "expense")
    return (
      <div className={card}>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-xl">🛒</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Groceries</p>
            <p className="text-xs text-slate-500">You paid · 3 ways</p>
          </div>
          <span className="amount font-semibold">{fmt(total)}</span>
        </div>
        <div className="mt-3 space-y-1 border-t border-rule pt-2.5 text-[13px]">
          {["You", "Maya", "Leo"].map((n) => (
            <div key={n} className="flex justify-between text-slate-600">
              <span>{n}</span>
              <span className="amount">{fmt(share)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  if (step === "balance")
    return (
      <div className={`${card} space-y-2.5`}>
        {["Maya", "Leo"].map((n) => (
          <div key={n} className="flex items-center gap-2.5 text-[14px]">
            <Avatar name={n} id={n} size="sm" />
            <span className="flex-1">{n} owes you</span>
            <span className="amount font-semibold text-credit-700">{fmt(share)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-xl bg-credit-50 px-3 py-2 text-[14px]">
          <span className="font-semibold text-credit-800">You get back</span>
          <span className="amount font-semibold text-credit-800">{fmt(share * 2)}</span>
        </div>
      </div>
    );
  return (
    <div className="space-y-2.5">
      <div className={`${card} flex items-center gap-3`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-credit-700 text-on-accent">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Maya paid you</p>
          <p className="text-xs text-slate-500">Recorded just now</p>
        </div>
        <span className="amount font-semibold">{fmt(share)}</span>
      </div>
      <div className="flex items-center gap-2.5 rounded-2xl border border-rule bg-sheet px-3.5 py-2.5 text-[14px]">
        <Avatar name="Maya" id="Maya" size="sm" />
        <span className="flex-1">Maya</span>
        <span className="font-semibold text-slate-500">Settled</span>
      </div>
    </div>
  );
}
