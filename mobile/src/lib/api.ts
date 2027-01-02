import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { cacheOwner, currentGeneration, dropCache, invalidate, readCache, writeCache } from "./cache";
import type { KindCard } from "@shared/kind-card-words";
import { useSession } from "./session";

/** The Paynest server. The app talks to the same database as the website. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://happy-share-smoky.vercel.app").replace(/\/$/, "");
/** Links shared with other people always point at the public website. */
export const SITE_URL = "https://happy-share-smoky.vercel.app";

/** While a screen is open it checks for other people's changes this often. */
const LIVE_MS = 15_000;
/** The screens open right now, so an alert that arrives can refresh them at once. */
const live = new Set<() => void>();

const NO_CONNECTION = "No connection. Pull down to try again.";

/** Whether the last request couldn't reach the server. */
let offline = false;
const watchers = new Set<() => void>();
function setOffline(next: boolean) {
  if (next === offline) return;
  offline = next;
  watchers.forEach((w) => w());
}
export function useOffline() {
  return useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
    () => offline,
    () => false,
  );
}

export async function request(path: string, token: string | null, init?: RequestInit) {
  const res = await fetch(API_URL + path, {
    ...init,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    credentials: "include",
  }).catch((e) => {
    setOffline(true);
    throw e;
  });
  setOffline(false);
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * Sends a request with the signed-in person's token. If the server says the token is no good,
 * it gets a brand-new one and tries once more. It never signs anyone out by itself:
 * a stale token right after opening the app used to log people out.
 */
function useAuthedRequest() {
  const { getToken, freshToken } = useSession();
  return useCallback(
    async (path: string, init?: RequestInit) => {
      const first = await request(path, await getToken(), init);
      if (first.res.status !== 401) return first;
      return request(path, await freshToken(), init);
    },
    [getToken, freshToken],
  );
}

/** Requests under way, so two parts of the app asking for the same thing share one answer. */
const inflight = new Map<string, ReturnType<typeof request>>();

const GONE = "This isn't there any more, or you no longer have access to it.";
/** Going back and forth between screens doesn't ask again for something this recent, unless something changed. */
const FRESH_MS = 5_000;
/** The oldest answer a form may be filled in from. */
export const FORM_MAX_AGE = 60_000;

/**
 * Loads a JSON path with the signed-in person's token. Shows what was saved last time at once,
 * then brings it up to date, and keeps it up to date while the screen is open.
 * Screens that fill in a form from the answer pass `maxAge`, so nobody edits (and saves back) old values.
 */
export function useApi<T>(path: string | null, { maxAge }: { maxAge?: number } = {}) {
  const send = useAuthedRequest();
  const [data, setData] = useState<T | null>(() => (path ? readCache<T>(path, maxAge) : null));
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  const latest = useRef(0); // only the newest request may change the screen
  const shown = useRef(data !== null);

  const load = useCallback(
    async (pull = false, quiet = false) => {
      if (!path) return;
      const turn = ++latest.current;
      const gen = currentGeneration();
      const person = cacheOwner();
      if (pull) setRefreshing(true);
      try {
        const key = `${person} ${gen} ${path}`;
        let ask = inflight.get(key);
        if (!ask || pull) {
          ask = send(path);
          inflight.set(key, ask);
          const mine = ask;
          const done = () => {
            if (inflight.get(key) === mine) inflight.delete(key);
          };
          mine.then(done, done);
        }
        const { res, body } = await ask;
        if (res.status === 401) throw new Error("Couldn't check your sign-in. Pull down to try again.");
        if (res.status === 404 || res.status === 403) {
          dropCache(path);
          if (alive.current && turn === latest.current) {
            shown.current = false;
            setData(null);
            setError(body.error ?? GONE);
          }
          return;
        }
        if (!res.ok) throw new Error(body.error ?? "Couldn't load. Pull down to try again.");
        const next = writeCache(path, body as T, gen, person);
        if (alive.current && turn === latest.current && person === cacheOwner()) {
          shown.current = true;
          setData(next);
          setError(null);
        }
      } catch (e) {
        const message = e instanceof Error && !/network|fetch/i.test(e.message) ? e.message : NO_CONNECTION;
        // With something on the screen, a background check stays quiet, and the bar at the top already says there's no connection.
        if (alive.current && turn === latest.current && (!shown.current || (!quiet && message !== NO_CONNECTION))) setError(message);
      } finally {
        if (alive.current && pull) setRefreshing(false);
      }
    },
    [path, send],
  );

  useEffect(() => {
    alive.current = true;
    const saved = path ? readCache<T>(path, maxAge) : null;
    shown.current = saved !== null;
    setData(saved);
    return () => {
      alive.current = false;
    };
  }, [path, maxAge]);

  // Whenever the screen is shown: load, unless it was just loaded. While it stays open: check every
  // few seconds, when the app is opened again, and when an alert arrives.
  useFocusEffect(
    useCallback(() => {
      if (!path) return;
      if (readCache(path, FRESH_MS) === null) load();
      const check = () => {
        if (AppState.currentState === "active") load(false, true);
      };
      const timer = setInterval(check, LIVE_MS);
      const sub = AppState.addEventListener("change", (s) => s === "active" && check());
      live.add(check);
      return () => {
        clearInterval(timer);
        sub.remove();
        live.delete(check);
      };
    }, [load, path]),
  );

  return { data, error, refreshing, refresh: () => load(true), reload: () => load(false) };
}

const prefetched = new Set<string>();

/**
 * Quietly gets screens the person is likely to open next, one at a time, so the first
 * visit opens at once. Only screens with nothing saved yet, and once per run of the app.
 */
export function usePrefetch(paths: string[]) {
  const send = useAuthedRequest();
  const list = paths.join("\n");
  useEffect(() => {
    if (!list) return;
    let stop = false;
    const timer = setTimeout(async () => {
      for (const path of list.split("\n")) {
        const person = cacheOwner();
        const gen = currentGeneration();
        const key = `${person} ${gen} ${path}`;
        if (stop || AppState.currentState !== "active") return;
        if (prefetched.has(`${person} ${path}`) || inflight.has(key) || readCache(path) !== null) continue;
        prefetched.add(`${person} ${path}`);
        const ask = send(path);
        inflight.set(key, ask); // opening the screen meanwhile waits for this answer instead of asking again
        try {
          const { res, body } = await ask;
          if (res.ok) writeCache(path, body, gen, person);
        } catch {
          return; // no connection: the screen loads when it's opened
        } finally {
          if (inflight.get(key) === ask) inflight.delete(key);
        }
      }
    }, 600);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [list, send]);
}

/** Changes nobody needs to see right away: they only mark saved screens as out of date. */
const QUIET = new Set(["markChatRead", "markAllRead", "sendMessage", "deleteMessage", "finishTour", "hideStart"]);
/** Changes after which the screen that's open closes: reloading it would only find it gone. */
const CLOSES = new Set(["deleteGroup", "deleteExpense", "deleteLoanPerson", "deleteAccount", "deleteIncome"]);

export type ActResult = { ok: boolean; error?: string; go?: string };

/**
 * Changes something on the server by running the website's own action
 * (so every rule, approval and notification is the same as on the website).
 */
export function useAct() {
  const send = useAuthedRequest();
  return useCallback(
    async (action: string, opts: { args?: string[]; form?: Record<string, string>; input?: unknown } = {}): Promise<ActResult> => {
      try {
        const { res, body } = await send("/api/v1/do", { method: "POST", body: JSON.stringify({ action, ...opts }) });
        if (res.status === 401) return { ok: false, error: "Couldn't check your sign-in. Try again in a moment." };
        if (res.ok && body.ok) {
          // Show the change on the open screen at once instead of at its next check.
          if (QUIET.has(action) || CLOSES.has(action)) invalidate();
          else refreshOpenScreens();
        }
        if (!res.ok && !body.error) return { ok: false, error: res.status === 404 ? "This was deleted." : "Something went wrong. Please try again." };
        return body as ActResult;
      } catch {
        return { ok: false, error: "No connection. Check your internet and try again." };
      }
    },
    [send],
  );
}

/** Marks every loaded screen as out of date (e.g. after the fingerprint lock or a pull elsewhere). */
export function invalidateAll() {
  invalidate();
}

/** Something changed on the server (an alert arrived): refresh the screen that's open now, and the others when shown. */
export function refreshOpenScreens() {
  invalidate();
  live.forEach((check) => check());
}

// ---------- Shapes of the server's answers ----------

export type Transfer = { from: string; to: string; amount: number };
export type GroupSummary = { id: string; name: string; icon: string; currency: string; people: number; role: string; balance: number; kind?: string };
export type GroupsResponse = { groups: GroupSummary[]; totals: { currency: string; owed: number; owe: number }[] };
export type StartInfo = { tour: boolean; steps: { key: "group" | "people" | "expense" | "settle"; done: boolean }[] | null; groupId: string | null };
export type MeResponse = { user: { id: string; name: string; email: string }; unread: number; start?: StartInfo };

export type GroupMember = { id: string; name: string; role: string; joined: boolean; active: boolean; balance: number; job?: string };
/** Someone an office form can pick. */
export type OfficeTeamMember = { id: string; name: string; job: string; earns: boolean; percent: number | null };
export type IncomeResponse = { id: string; description: string; amount: number; date: string; memberId: string | null; memberName: string | null; percent: number | null };
export type GroupExpense = {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  createdAt: string;
  repeating: boolean;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number }[];
};
export type GroupPayment = { id: string; from: string; to: string; amount: number; date: string; createdAt: string; note: string | null };
export type GroupResponse = {
  group: { id: string; name: string; icon: string; currency: string; requireApproval: boolean; membersCanAddPeople: boolean; membersSeeAll?: boolean; kind?: string; inviteUrl: string };
  /** true: a member who only gets their own figures (see lib/privacy.ts on the server). */
  own?: boolean;
  card?: KindCard | null;
  me: { memberId: string; role: string };
  waiting: number;
  repeatingCount: number;
  totalSpent: number;
  expenseCount: number;
  members: GroupMember[];
  transfers: Transfer[];
  expenses: GroupExpense[];
  payments: GroupPayment[];
  hasMore: boolean;
  show: number;
  chatUnread?: number;
  /** Offices: the people the forms can pick (staff only get themselves). */
  staff?: OfficeTeamMember[];
};

export type ExpenseResponse = {
  receipt: {
    groupName: string;
    number: string;
    icon: string;
    description: string;
    category: string;
    date: string;
    amount: number;
    currency: string;
    payers: { name: string; amount: number }[];
    shares: { name: string; amount: number; isMe: boolean }[];
    splitLabel: string;
    footnote: string;
  };
  repeating: boolean;
  /** Missing in copies saved by an older version. */
  canEdit?: boolean;
  initial: null | {
    description: string;
    amount: string;
    category: string;
    date: string;
    splitType: "equal" | "exact";
    payers: { memberId: string; amount: string }[];
    splits: { memberId: string; value: string }[];
    /** Office expenses. */
    office?: { ownMoney: boolean; percent: number; members: string[] } | null;
    staff?: { id: string; name: string }[];
  };
};

export type ApprovalsResponse = {
  manages: boolean;
  requireApproval: boolean;
  pending: { id: string; kind: string; summary: string; memberId: string; memberName: string; isMine: boolean; createdAt: string; details: string[] }[];
  done: { id: string; summary: string; status: string; isMine: boolean; memberName: string; decidedBy: string | null; decidedAt: string | null }[];
};

export type RecurringResponse = {
  bills: {
    id: string;
    description: string;
    amount: number;
    category: string;
    frequency: string;
    dayOfMonth: number | null;
    nextDate: string;
    active: boolean;
    payers: string[];
    splits: string[];
    ownMoney?: boolean;
    staffPercent?: number | null;
    staff?: { memberId: string; amount: number }[];
  }[];
};

export type ActivityResponse = { items: { id: string; actorName: string; message: string; createdAt: string }[] };

export type ReportResponse = {
  month: string;
  thisMonth: string;
  own?: boolean;
  report: {
    month: string;
    total: number;
    count: number;
    categories: { key: string; label: string; icon: string; amount: number; percent: number }[];
    people: { memberId: string; share: number; paid: number }[];
    top: { description: string; amount: number; date: string }[];
    settledTotal: number;
    settledCount: number;
  };
  transfers: Transfer[];
  names: Record<string, string>;
  text: string;
};

export type LoansResponse = { people: { id: string; name: string; currency: string; balance: number }[]; totals: { currency: string; owed: number; owe: number }[] };
export type LoanEntry = { id: string; type: "gave" | "got"; amount: number; note: string | null; date: string };
export type LoanResponse = { person: { id: string; name: string; currency: string }; me: string; entries: LoanEntry[] };

export type NotificationsResponse = {
  items: { id: string; kind: string; title: string; body: string; url: string | null; readAt: string | null; createdAt: string }[];
};

export type JoinResponse =
  | { found: false }
  | { found: true; groupId: string; name: string; member: boolean; userName: string; names: string[]; unclaimed: { id: string; name: string }[] };
