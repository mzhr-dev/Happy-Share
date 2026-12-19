"use client";

import { useRouter } from "next/navigation";
import { setNavDir } from "@/lib/nav-dir";

/** Back arrow for pages you can reach from anywhere: goes to the page you came from, or home. */
export function HistoryBack() {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() => {
        setNavDir("back");
        if (window.history.length > 1) router.back();
        else router.push("/");
      }}
      className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rule bg-sheet text-ink transition hover:bg-slate-100 active:scale-90"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
  );
}
