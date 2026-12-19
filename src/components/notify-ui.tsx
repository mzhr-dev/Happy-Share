"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { markAllRead } from "@/app/actions/notifications";
import { haptic } from "@/lib/haptics";
import { inInstalledApp, platform } from "@/lib/platform";
import { blockedHelp, disablePush, enablePush, pushIsOn, pushSupported, refreshPush } from "@/lib/push";

/** Runs on app pages: keeps this phone's notification sign-up current. */
export function PushKeeper() {
  const pathname = usePathname();
  useEffect(() => {
    if (/^\/(groups|loans|account|notifications)/.test(pathname)) refreshPush().catch(() => {});
  }, [pathname]);
  return null;
}

/** The switch in Your account → This phone. */
export function PushSetting() {
  const [state, setState] = useState<"loading" | "unsupported" | "on" | "off">("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!pushSupported()) setState("unsupported");
    else {
      pushIsOn()
        .then((on) => setState(on ? "on" : "off"))
        .catch(() => setState("off"));
      if (Notification.permission === "denied") setMsg(blockedHelp());
    }
  }, []);

  if (state === "loading") return <p className="text-sm text-slate-500">Checking this device…</p>;
  if (state === "unsupported")
    return (
      <div>
        <p className="text-[15px] font-medium">Notifications</p>
        <p className="text-[13px] leading-snug text-slate-500">
          This browser can&apos;t show notifications. {platform() === "ios" ? "Add Paynest to your home screen first, then turn them on there." : "Try the Paynest app or Chrome."}
        </p>
      </div>
    );

  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">Notifications</span>
          <span className="block text-[13px] leading-snug text-slate-500">When someone adds an expense, pays you, or a change needs your approval.</span>
        </span>
        <input
          type="checkbox"
          className="peer sr-only"
          checked={state === "on"}
          disabled={busy}
          onChange={async (e) => {
            setBusy(true);
            setMsg("");
            if (e.target.checked) {
              const res = await enablePush().catch((err) => ({ error: String(err) }));
              if (res.error) setMsg(res.error);
              else {
                setState("on");
                haptic(12);
                setMsg("Notifications are on ✓");
              }
            } else {
              await disablePush().catch(() => {});
              setState("off");
              setMsg("Notifications are off on this phone");
            }
            setBusy(false);
          }}
        />
        <span
          aria-hidden="true"
          className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-credit-700 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-credit-700"
        />
      </label>
      {msg && <p role="status" className={`mt-2 text-sm font-medium ${msg.includes("✓") || msg.endsWith("phone") ? "text-credit-800" : "text-debit-700"}`}>{msg}</p>}
    </div>
  );
}

const PROMPT_KEY = "paynest.notify.hide";

/** A one-time card on the groups page inviting people to turn notifications on. */
export function NotifyPrompt() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!pushSupported() || Notification.permission !== "default") return;
    if (Date.now() < Number(localStorage.getItem(PROMPT_KEY) || 0)) return;
    // In a phone browser the "Get the app" card comes first.
    if (!inInstalledApp() && platform() !== "desktop") return;
    setShow(true);
  }, []);
  if (!show) return null;
  const hide = (days: number) => {
    localStorage.setItem(PROMPT_KEY, String(Date.now() + days * 864e5));
    setShow(false);
  };
  return (
    <aside aria-label="Turn on notifications" className="unfold card mb-6 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-credit-50 text-credit-700">
          <BellIcon size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-tight">Know when something changes</p>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-500">Get a notification when someone adds an expense, pays you, or needs your approval.</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-debit-50 px-3.5 py-2.5 text-sm text-debit-800">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn-secondary flex-1 py-2.5 text-sm" onClick={() => hide(30)}>
          Not now
        </button>
        <button
          type="button"
          disabled={busy}
          className="btn-primary flex-1 py-2.5 text-sm"
          onClick={async () => {
            setBusy(true);
            const res = await enablePush();
            setBusy(false);
            if (res.error) setError(res.error);
            else {
              haptic(12);
              hide(3650);
            }
          }}
        >
          {busy ? "Turning on…" : "Turn on"}
        </button>
      </div>
    </aside>
  );
}

/** Marks everything read once the list is on screen, and clears the app icon's badge. */
export function MarkRead({ unread }: { unread: number }) {
  useEffect(() => {
    if ("clearAppBadge" in navigator) (navigator as Navigator & { clearAppBadge: () => Promise<void> }).clearAppBadge().catch(() => {});
    if (unread > 0) markAllRead().catch(() => {});
  }, [unread]);
  return null;
}

export function BellIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 13 6 8z" />
      <path d="M10 18.5a2 2 0 004 0" />
    </svg>
  );
}
