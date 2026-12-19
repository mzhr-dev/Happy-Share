"use client";

/** True inside the installed Paynest app (Android app or home-screen app), not in a browser tab. */
export function inInstalledApp() {
  if (typeof window === "undefined") return false;
  if (sessionStorage.getItem("paynest.app") === "1") return true;
  const yes =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith("android-app://");
  if (yes) sessionStorage.setItem("paynest.app", "1");
  return yes;
}

export type Platform = "android" | "ios" | "desktop";

export function platform(): Platform {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

export const APK_URL = "/download/Paynest.apk";
