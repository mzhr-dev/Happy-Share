"use client";

/**
 * Chrome on a computer can install Paynest as an app. It offers this through a
 * "beforeinstallprompt" event that fires once, early, so we keep it here.
 */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let saved: PromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as PromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    listeners.forEach((fn) => fn());
  });
}

export const canInstall = () => !!saved;

export function onInstallChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function install() {
  if (!saved) return false;
  await saved.prompt();
  const { outcome } = await saved.userChoice;
  saved = null;
  listeners.forEach((fn) => fn());
  return outcome === "accepted";
}
