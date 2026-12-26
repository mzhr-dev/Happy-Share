import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { AppState, Platform } from "react-native";

/**
 * The last answer the server gave for each screen, so screens open at once
 * and are then brought up to date.
 *
 * - It belongs to one person. Signing out (or someone else signing in) wipes it.
 * - It's kept in the app's private cache folder, which phone backups skip.
 * - A new app version starts empty, because the shape of the answers may differ.
 * - `generation` goes up after every change. Anything saved before that is
 *   out of date: it may be shown while loading, but never fills in a form.
 */
type Entry = { json: string; body: unknown; at: number; gen: number };

const VERSION = `1-${Constants.expoConfig?.version ?? ""}`;
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 60;
const MAX_CHARS = 1_500_000;
const RESTAMP_MS = 5 * 60_000; // unchanged answers only rewrite the file this often
const NAME = "paynest-screens.json";

const entries = new Map<string, Entry>();
let owner: string | null = null;
let generation = 0;

// ---------- The file ----------

const web = Platform.OS === "web";

function readFile(): string | null {
  try {
    if (web) return globalThis.localStorage?.getItem(NAME) ?? null;
    const f = new File(Paths.cache, NAME);
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

function writeFile(text: string | null) {
  try {
    if (web) {
      if (text === null) globalThis.localStorage?.removeItem(NAME);
      else globalThis.localStorage?.setItem(NAME, text);
      return;
    }
    const f = new File(Paths.cache, NAME);
    if (text !== null) f.writeSync(text);
    else if (f.exists) f.delete();
  } catch {
    // Not saved: the next start just loads from the server.
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  if (!timer) return;
  clearTimeout(timer);
  timer = null;
  if (!owner) return;
  const keep: [string, number, unknown][] = [];
  let size = 0;
  for (const [path, e] of [...entries].sort((a, b) => b[1].at - a[1].at)) {
    if (keep.length >= MAX_ENTRIES || size + e.json.length > MAX_CHARS) break;
    size += e.json.length;
    keep.push([path, e.at, e.body]);
  }
  writeFile(JSON.stringify({ v: VERSION, owner, entries: keep }));
}

function saveSoon() {
  timer ??= setTimeout(flush, 1000);
}

AppState.addEventListener("change", (s) => {
  if (s !== "active") flush();
});

// ---------- Whose cache it is ----------

/** Opens the signed-in person's saved screens; `null` (signed out) wipes everything. */
export function openCache(person: string | null) {
  if (person !== null && person === owner) return;
  if (timer) clearTimeout(timer);
  timer = null;
  entries.clear();
  owner = person;
  generation++;
  if (person === null) return writeFile(null);
  try {
    const saved = JSON.parse(readFile() ?? "null") as { v: string; owner: string; entries: [string, number, unknown][] } | null;
    if (saved?.v === VERSION && saved.owner === person) {
      const now = Date.now();
      // gen -1: from an earlier run, so always checked with the server.
      for (const [path, at, body] of saved.entries) if (now - at < KEEP_MS) entries.set(path, { json: JSON.stringify(body), body, at, gen: -1 });
    } else if (saved) writeFile(null);
  } catch {
    writeFile(null);
  }
}

export const cacheOwner = () => owner;

/** Who the saved screens belong to, before the sign-in check has finished (or with no internet). */
export function savedOwner(): string | null {
  try {
    const saved = JSON.parse(readFile() ?? "null") as { v: string; owner: string } | null;
    return saved?.v === VERSION ? saved.owner : null;
  } catch {
    return null;
  }
}

// ---------- Reading and writing ----------

export const currentGeneration = () => generation;

/** Something changed: everything saved so far is out of date. */
export function invalidate() {
  generation++;
}

/** What to show for a path right now. With `maxAge`, only an answer that recent and not out of date. */
export function readCache<T>(path: string, maxAge?: number): T | null {
  const e = entries.get(path);
  if (!e) return null;
  if (maxAge !== undefined && (e.gen !== generation || Date.now() - e.at > maxAge)) return null;
  return e.body as T;
}

/**
 * Saves an answer and returns what to show. `gen` and `person` are from when the
 * request started, so an answer that was overtaken by a change, or that belongs to
 * someone who has signed out, never replaces a newer one.
 */
export function writeCache<T>(path: string, body: T, gen: number, person: string | null): T {
  if (person === null || person !== owner) return body;
  const old = entries.get(path);
  if (old && old.gen > gen) return old.body as T;
  const json = JSON.stringify(body);
  const same = old?.json === json;
  const now = Date.now();
  // The same object back when nothing changed, so the screen doesn't redraw.
  const kept = same ? (old!.body as T) : body;
  entries.set(path, { json, body: kept, at: now, gen });
  if (!same || now - old!.at > RESTAMP_MS) saveSoon();
  return kept;
}

/** Forgets a path that's gone; for a group or loan, everything under it too. */
export function dropCache(path: string) {
  const root = /^\/api\/v1\/(groups|loans)\/[^/?]+(?=\?|$|\/chat$)/.exec(path)?.[0];
  for (const key of [...entries.keys()]) if (key === path || (root && (key.startsWith(`${root}/`) || key.startsWith(`${root}?`) || key === root))) entries.delete(key);
  saveSoon();
}
