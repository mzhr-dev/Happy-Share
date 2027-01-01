/**
 * Home budgets: how much may be spent a month, per category and in total.
 * Pure functions (no database), shared by the website and the phone app.
 */
import { CATEGORIES } from "./categories";

export const TOTAL = "total";

export type BudgetLine = { key: string; label: string; icon: string; spent: number; limit: number | null };
export type BudgetPage = {
  month: string;
  thisMonth: string;
  currency: string;
  groupName: string;
  canEdit: boolean;
  /** true: a member who only sees their own spending, without the household's budget. */
  ownOnly: boolean;
  total: { spent: number; limit: number | null };
  /** The total as it was typed in (null: it's what the categories add up to). */
  totalSet: number | null;
  lines: BudgetLine[];
};

/** One line per category that has a budget or spending, the closest to its limit first. */
export function budgetLines(spent: Map<string, number>, limits: Map<string, number>): BudgetLine[] {
  const keys = new Set([...spent.keys(), ...limits.keys()]);
  keys.delete(TOTAL);
  const used = (l: BudgetLine) => (l.limit ? l.spent / l.limit : -1);
  return [...keys]
    .map((key) => ({ key, ...(CATEGORIES[key] ?? CATEGORIES.general!), spent: spent.get(key) ?? 0, limit: limits.get(key) ?? null }))
    .sort((a, b) => used(b) - used(a) || b.spent - a.spent);
}

/** The household's limit: the total one, or what the category budgets add up to. */
export function totalLimit(limits: Map<string, number>): number | null {
  const total = limits.get(TOTAL);
  if (total) return total;
  const sum = [...limits.values()].reduce((a, b) => a + b, 0);
  return sum || null;
}

export type BudgetTone = "ok" | "near" | "over" | "none";
export function budgetTone(spent: number, limit: number | null): BudgetTone {
  if (!limit) return "none";
  return spent > limit ? "over" : spent >= limit * 0.8 ? "near" : "ok";
}

/** Limits that one more expense pushed past: before was within, after is over. */
export function crossed(before: Map<string, number>, after: Map<string, number>, limits: Map<string, number>): string[] {
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const over = (m: Map<string, number>, key: string, limit: number) => (key === TOTAL ? sum(m) : m.get(key) ?? 0) > limit;
  return [...limits].filter(([key, limit]) => limit > 0 && !over(before, key, limit) && over(after, key, limit)).map(([key]) => key);
}
