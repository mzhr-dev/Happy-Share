"use client";

import { getPushKey, removePushSubscription, savePushSubscription } from "@/app/actions/notifications";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function pushIsOn() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return !!(await reg?.pushManager.getSubscription());
}

/** Asks the phone for permission and signs this device up for notifications. */
export async function enablePush(): Promise<{ error?: string }> {
  if (!pushSupported()) return { error: "This browser can't show notifications." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    return { error: permission === "denied" ? "Notifications are blocked. Allow them for Paynest in your phone's settings, then try again." : "Notifications weren't turned on." };
  try {
    const key = await getPushKey();
    if (!key) return { error: "Notifications aren't set up on the server yet." };
    const reg = await registration();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
    return await savePushSubscription(sub.toJSON());
  } catch {
    return { error: "Couldn't turn on notifications on this device. Try again." };
  }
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
  const reg = await registration();
  const sub = await reg.pushManager.getSubscription();
  if (sub) await savePushSubscription(sub.toJSON()).catch(() => {});
}
