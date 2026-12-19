"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { canInstall, install, onInstallChange } from "@/lib/install-prompt";
import { APK_URL, inInstalledApp, platform, type Platform } from "@/lib/platform";

const HIDE_KEY = "paynest.getapp.hide";
const HIDE_DAYS = 14;

/**
 * Shown only in a browser tab (never inside the app): a small card offering
 * the Android app, the iPhone home-screen app, or the computer app.
 */
export function GetAppBanner() {
  const [kind, setKind] = useState<Platform | null>(null);

  useEffect(() => {
    if (inInstalledApp()) return;
    if (Date.now() < Number(localStorage.getItem(HIDE_KEY) || 0)) return;
    const p = platform();
    if (p !== "desktop") {
      setKind(p);
      return;
    }
    const check = () => setKind(canInstall() ? "desktop" : null);
    check();
    return onInstallChange(check);
  }, []);

  if (!kind) return null;

  const hide = () => {
    localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5));
    setKind(null);
  };
  const text = {
    android: "Full screen, with fingerprint lock.",
    ios: "Opens full screen from your home screen.",
    desktop: "Open it like any other app on this computer.",
  }[kind];

  return (
    <aside aria-label="Get the app" className="unfold card mb-6 flex items-center gap-3 p-3.5 pr-2 sm:p-4">
      <AppMark />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-tight">Get the Paynest app</p>
        <p className="mt-0.5 text-[13px] leading-snug text-slate-500">{text}</p>
      </div>
      {kind === "android" && (
        <a href={APK_URL} download="Paynest.apk" className="btn-primary shrink-0 px-4 py-2 text-sm">
          Download
        </a>
      )}
      {kind === "ios" && (
        <Link href="/download#iphone" className="btn-primary shrink-0 px-4 py-2 text-sm">
          How
        </Link>
      )}
      {kind === "desktop" && (
        <button type="button" onClick={() => install()} className="btn-primary shrink-0 px-4 py-2 text-sm">
          Install
        </button>
      )}
      <button type="button" onClick={hide} aria-label="Not now" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-ink">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </aside>
  );
}

/** The app icon, small. */
export function AppMark({ size = 44 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icon-192.png" alt="" width={size} height={size} className="shrink-0 rounded-[22%] shadow-[0_2px_6px_rgb(15_36_18/0.15)]" />
  );
}

/** Renders its children only in a browser tab, not inside the installed app. */
export function OnlyInBrowser({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!inInstalledApp()), []);
  return show ? <>{children}</> : null;
}

/** The download / install buttons on the /download page. */
export function DownloadButton() {
  return (
    <a href={APK_URL} download="Paynest.apk" className="btn-primary w-full py-4 text-[17px] no-underline sm:w-auto sm:px-8">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
      </svg>
      Download for Android
    </a>
  );
}

export function InstallOnComputer() {
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const check = () => setReady(canInstall());
    check();
    return onInstallChange(check);
  }, []);
  if (done) return <p className="font-semibold text-credit-800">Installed ✓ Look for Paynest with your other apps.</p>;
  if (!ready) return null;
  return (
    <button type="button" className="btn-secondary" onClick={async () => setDone(await install())}>
      Install on this computer
    </button>
  );
}
