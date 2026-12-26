import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useSession } from "./session";

/** The Paynest server. The app talks to the same database as the website. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://happy-share-smoky.vercel.app").replace(/\/$/, "");
/** Links shared with other people always point at the public website. */
export const SITE_URL = "https://happy-share-smoky.vercel.app";

// Last answer for each path, so going back to a screen shows it at once while it refreshes.
const cache = new Map<string, unknown>();
let generation = 0; // bumped after every change, so screens reload when shown again

/** While a screen is open it checks for other people's changes this often. */
const LIVE_MS = 15_000;
/** The screens open right now, so an alert that arrives can refresh them at once. */
const live = new Set<() => void>();

const NO_CONNECTION = "No connection. Pull down to try again.";

export async function request(path: string, token: string | null, init?: RequestInit) {
  const res = await fetch(API_URL + path, {
    ...init,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    credentials: "include",
  });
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

/** Loads a JSON path with the signed-in person's token; keeps it fresh while the screen is open, so changes made by other people show up too. */
export function useApi<T>(path: string | null) {
  const send = useAuthedRequest();
  const [data, setData] = useState<T | null>(() => (path ? ((cache.get(path) as T) ?? null) : null));
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  const seen = useRef(-1);
  const latest = useRef(0); // only the newest request may change the screen

  const load = useCallback(
    async (pull = false, quiet = false) => {
      if (!path) return;
      const turn = ++latest.current;
      seen.current = generation;
      if (pull) setRefreshing(true);
      try {
        const { res, body } = await send(path);
        if (res.status === 401) throw new Error("Couldn't check your sign-in. Pull down to try again.");
        if (!res.ok) throw new Error(body.error ?? "Couldn't load. Pull down to try again.");
        if (turn !== latest.current) return;
        cache.set(path, body);
        if (alive.current) {
          // Nothing new: keep the old object so the screen doesn't redraw.
          setData((now) => (now && JSON.stringify(now) === JSON.stringify(body) ? now : (body as T)));
          setError(null);
        }
      } catch (e) {
        if (alive.current && !quiet && turn === latest.current) setError(e instanceof Error && !/network|fetch/i.test(e.message) ? e.message : NO_CONNECTION);
      } finally {
        if (alive.current && pull) setRefreshing(false);
      }
    },
    [path, send],
  );

  useEffect(() => {
    alive.current = true;
    if (path) setData((cache.get(path) as T) ?? null);
    load();
    return () => {
      alive.current = false;
    };
  }, [load, path]);

  // Coming back to this screen: load again. While it stays open: check every few seconds,
  // when the app is opened again, and when an alert arrives.
  useFocusEffect(
    useCallback(() => {
      if (!path) return;
      if (seen.current !== -1) load(false, seen.current === generation);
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
        if (res.ok && body.ok) generation++;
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
  generation++;
}

/** Something changed on the server (an alert arrived): refresh the screen that's open now, and the others when shown. */
export function refreshOpenScreens() {
  generation++;
  live.forEach((check) => check());
}

// ---------- Shapes of the server's answers ----------

export type Transfer = { from: string; to: string; amount: number };
export type GroupSummary = { id: string; name: string; icon: string; currency: string; people: number; role: string; balance: number };
export type GroupsResponse = { groups: GroupSummary[]; totals: { currency: string; owed: number; owe: number }[] };
export type StartInfo = { tour: boolean; steps: { key: "group" | "people" | "expense" | "settle"; done: boolean }[] | null; groupId: string | null };
export type MeResponse = { user: { id: string; name: string; email: string }; unread: number; start?: StartInfo };

export type GroupMember = { id: string; name: string; role: string; joined: boolean; active: boolean; balance: number };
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
  group: { id: string; name: string; icon: string; currency: string; requireApproval: boolean; membersCanAddPeople: boolean; inviteUrl: string };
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
  initial: {
    description: string;
    amount: string;
    category: string;
    date: string;
    splitType: "equal" | "exact";
    payers: { memberId: string; amount: string }[];
    splits: { memberId: string; value: string }[];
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
  }[];
};

export type ActivityResponse = { items: { id: string; actorName: string; message: string; createdAt: string }[] };

export type ReportResponse = {
  month: string;
  thisMonth: string;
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
