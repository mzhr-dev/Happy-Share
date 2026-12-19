import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "./session";

/** The Paynest server. The app talks to the same database as the website. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://happy-share-smoky.vercel.app").replace(/\/$/, "");

export type GroupSummary = { id: string; name: string; icon: string; currency: string; people: number; role: string; balance: number };
export type GroupsResponse = { groups: GroupSummary[]; totals: { currency: string; owed: number; owe: number }[] };
export type MeResponse = { user: { id: string; name: string; email: string }; unread: number };
export type GroupResponse = {
  group: { id: string; name: string; icon: string; currency: string; requireApproval: boolean };
  me: { memberId: string; role: string; balance: number };
  totalSpent: number;
  expenseCount: number;
  people: { id: string; name: string; role: string; joined: boolean; isMe: boolean; balance: number }[];
  transfers: { from: string; to: string; amount: number }[];
  names: Record<string, string>;
  expenses: { id: string; description: string; amount: number; category: string; date: string; paidBy: string[]; myShare: number; iPaid: number }[];
  payments: { id: string; from: string; to: string; amount: number; date: string; note: string | null }[];
  hasMore: boolean;
};

/** Loads a JSON path from the server with the signed-in person's token. */
export function useApi<T>(path: string) {
  const { getToken, signOut } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);

  const load = useCallback(
    async (pull = false) => {
      if (pull) setRefreshing(true);
      try {
        const token = await getToken();
        const res = await fetch(API_URL + path, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: "include",
        });
        const body = await res.json().catch(() => ({}));
        if (res.status === 401) await signOut();
        if (!res.ok) throw new Error(body.error ?? "Couldn't load. Pull down to try again.");
        if (alive.current) {
          setData(body as T);
          setError(null);
        }
      } catch (e) {
        if (alive.current) setError(e instanceof Error && e.message !== "Network request failed" ? e.message : "No connection. Pull down to try again.");
      } finally {
        if (alive.current) setRefreshing(false);
      }
    },
    [path, getToken, signOut],
  );

  useEffect(() => {
    alive.current = true;
    load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  return { data, error, refreshing, refresh: () => load(true) };
}
