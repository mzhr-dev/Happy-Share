"use client";

import { getPushKey, removePushSubscription, savePushSubscription } from "@/app/actions/notifications";
import { inInstalledApp, platform } from "@/lib/platform";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Gives up on a step that never answers, so the switch can't get stuck. */
function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error(`${what} took too long`)), ms))]);
}

async function registration() {
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  if (!reg.active) await within(navigator.serviceWorker.ready, 15000, "Starting notifications");
  return reg;
}

export async function pushIsOn() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return !!(await reg?.pushManager.getSubscription());
}

/** What to do when notifications are blocked, in words for this device. */
export function blockedHelp() {
  if (inInstalledApp())
    return "Notifications are blocked for Paynest. Open your phone's Settings → Apps → Paynest → Notifications and allow them, then try again. If you have Paynest 1.2, update it from the Download page first.";
  if (platform() === "android") return "Notifications are blocked for this site. Tap the icon next to the address bar → Permissions → Notifications → Allow, then try again.";
  return "Notifications are blocked for this site. Allow them in your browser's site settings (the icon next to the address), then try again.";
}

/** Asks the phone for permission and signs this device up for notifications. */
export async function enablePush(): Promise<{ error?: string }> {
  if (!pushSupported()) return { error: "This browser can't show notifications." };
  if (Notification.permission === "denied") return { error: blockedHelp() };
  let step = "Asking for permission";
  try {
    const permission = Notification.permission === "granted" ? "granted" : await within(Notification.requestPermission(), 60000, step);
    if (permission !== "granted") return { error: permission === "denied" ? blockedHelp() : "Notifications weren't turned on. Tap the switch again and choose Allow." };
    step = "Getting the key";
    const key = await getPushKey();
    if (!key) return { error: "Notifications aren't set up on the server yet." };
    step = "Starting notifications";
    const reg = await registration();
    step = "Signing this device up";
    const appKey = keyBytes(key);
    let sub = await reg.pushManager.getSubscription();
    // A sign-up made with an older key can't be reused: start fresh.
    if (sub && !sameKey(sub.options.applicationServerKey, appKey)) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await within(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey }), 20000, step);
    step = "Saving";
    return await savePushSubscription(sub.toJSON());
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { error: `Couldn't turn on notifications (${step}: ${why}). Try again, or tell us this message.` };
  }
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array) {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await removePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  }
}

/** Once per visit: keep this device's sign-up linked to whoever is signed in now. */
export async function refreshPush() {
  if (!pushSupported() || Notification.permission !== "granted" || sessionStorage.getItem("paynest.push") === "1") return;
  sessionStorage.setItem("paynest.push", "1");
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await savePushSubscription(sub.toJSON()).catch(() => {});
}
