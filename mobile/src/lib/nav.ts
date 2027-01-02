import { router } from "expo-router";

/** Turns a website address an action answered with into the app screen, and goes there. */
export function goTo(go: string | undefined, fallback: string) {
  const url = go ?? fallback;
  const [path, query] = url.split("?");
  let target = screenPath(path);
  if (path === "/groups" || path === "/") target = "/home";
  else if (path === "/loans") target = "/home?tab=loans";
  if (query && target !== "/home") target += `?${query}`;
  router.dismissTo(target as never);
}

/** Website pages that are a section or a form of their own in the app. */
function screenPath(path: string) {
  return path.replace(/^(\/groups\/[^/]+)\/expenses\/new$/, "$1/expense").replace(/^(\/groups\/[^/]+)\/recurring\/([^/]+)$/, "$1/bill/$2").replace(/^(\/groups\/[^/]+)\/salary\/new$/, "$1/staff/new").replace(/^(\/groups\/[^/]+)\/salary\/([^/]+)\/edit$/, "$1/staff/$2");
}

/** The app screen for a website address (notification links). */
export function appPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const [path, hash] = url.replace(/^https?:\/\/[^/]+/, "").split("#");
  // A chat alert points at one message: the chat screen scrolls to it.
  if (/^\/groups\/[^/]+\/chat$/.test(path) && hash?.startsWith("m-")) return `${path}?m=${hash.slice(2)}`;
  if (path === "/groups" || path === "/") return "/home";
  if (path === "/loans") return "/home?tab=loans";
  if (/^\/groups\/[^/]+\/expenses\/new/.test(path)) return path.replace(/\/expenses\/new.*/, "/expense");
  if (/^\/(groups|loans|join|notifications|account)/.test(path)) return screenPath(path);
  return null;
}

let invite: string | null = null;
/** Remembers an invite opened while signed out, so joining goes on right after signing in. */
export function keepInvite(code: string) {
  invite = code;
}
/** The remembered invite, once. */
export function takeInvite() {
  const code = invite;
  invite = null;
  return code;
}
