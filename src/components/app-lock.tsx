"use client";

import { useClerk } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "@/components/ui";
import { disableLock, HIDDEN_AT, lockId, RELOCK_AFTER_MS, UNLOCKED, verifyLock } from "@/lib/app-lock";

// Pages anyone can see stay open; everything with your money is locked.
const OPEN = ["/", "/login", "/signup", "/privacy", "/delete-account", "/download"];
const isOpen = (path: string) => OPEN.some((p) => path === p || (p !== "/" && path.startsWith(`${p}/`)));

/** Covers the app until the fingerprint is given, when the lock is on for this device. */
export function AppLock() {
  const path = usePathname();
  const clerk = useClerk();
  const [locked, setLocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const unlock = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    const ok = await verifyLock();
    setBusy(false);
    if (ok) setLocked(false);
    else setFailed(true);
  }, []);

  // Lock when the app opens, and again after a minute in the background.
  useEffect(() => {
    const check = () => {
      if (lockId() && !sessionStorage.getItem(UNLOCKED)) setLocked(true);
    };
    check();
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        sessionStorage.setItem(HIDDEN_AT, String(Date.now()));
      } else {
        const at = Number(sessionStorage.getItem(HIDDEN_AT) || 0);
        if (at && Date.now() - at > RELOCK_AFTER_MS) sessionStorage.removeItem(UNLOCKED);
        check();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const show = locked && !isOpen(path);
  // Ask straight away when the lock appears; the button is there if that's dismissed.
  useEffect(() => {
    if (show) void unlock();
  }, [show, unlock]);
  useEffect(() => {
    document.documentElement.style.overflow = show ? "hidden" : "";
  }, [show]);

  if (!show) return null;
  return (
    <div data-locked role="dialog" aria-modal="true" aria-label="Paynest is locked" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-paper px-6 text-center">
      <Logo className="text-xl" />
      <div className="pop-in mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-credit-50 text-credit-700">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 11v3a8 8 0 0 1-1 4M8.5 13.5c0 2-.4 3.6-1.2 5M15.5 13c0 1.3-.1 2.6-.4 3.8M12 7a4 4 0 0 1 4 4M8 11a4 4 0 0 1 1.2-2.8M5 15.5c.6-1.4 1-2.9 1-4.5a6 6 0 0 1 9-5.2M18.3 9c.5.9.7 1.9.7 3 0 .7 0 1.3-.1 2" />
        </svg>
      </div>
      <h1 className="mt-5 text-[22px] font-semibold tracking-tight">Paynest is locked</h1>
      <p className="mt-1 max-w-xs text-[15px] text-slate-600">{failed ? "That didn't work. Try again." : "Use your fingerprint or face to open it."}</p>
      <button type="button" onClick={unlock} disabled={busy} className="btn-primary mt-8 w-full max-w-xs py-3.5">
        {busy ? "Waiting…" : "Unlock"}
      </button>
      <button
        type="button"
        className="mt-4 py-2 text-sm font-semibold text-slate-500 underline underline-offset-4"
        onClick={async () => {
          // Can't use the fingerprint? Sign out; signing in again with your password opens the app.
          disableLock();
          setLocked(false);
          await clerk.signOut({ redirectUrl: "/login" }).catch(() => (window.location.href = "/login"));
        }}
      >
        Sign out and use your password
      </button>
    </div>
  );
}
