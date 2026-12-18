// Turning "who shares this expense" into exact paisa amounts.

export type SplitType = "equal" | "exact" | "percent" | "shares";
export const SPLIT_TYPES: SplitType[] = ["equal", "exact", "percent", "shares"];

export type SplitEntry = { memberId: string; value: number }; // value meaning depends on split type
export type SplitResult = { memberId: string; amount: number; input: number | null };

/**
 * Divide `total` into whole units in proportion to `weights`, so the parts
 * always add up to exactly `total` (largest-remainder method; ties go to the
 * earlier entry, so results are stable).
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error("weights must add up to more than zero");
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map((x) => Math.floor(x));
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) parts[order[k].i]++;
  return parts;
}

/**
 * total: expense amount in paisa.
 * entries: the people sharing it. `value` is ignored for "equal",
 * is an amount in paisa for "exact", a percentage for "percent",
 * and a number of shares for "shares".
 */
export function computeSplit(
  total: number,
  type: SplitType,
  entries: SplitEntry[],
): { ok: true; splits: SplitResult[] } | { ok: false; error: string } {
  if (!Number.isInteger(total) || total <= 0) return { ok: false, error: "Amount must be more than zero." };
  if (entries.length === 0) return { ok: false, error: "Pick at least one person to split with." };
  if (new Set(entries.map((e) => e.memberId)).size !== entries.length)
    return { ok: false, error: "A person is listed twice." };

  switch (type) {
    case "equal": {
      const parts = allocate(total, entries.map(() => 1));
      return { ok: true, splits: entries.map((e, i) => ({ memberId: e.memberId, amount: parts[i], input: null })) };
    }
    case "exact": {
      if (entries.some((e) => !Number.isInteger(e.value) || e.value < 0))
        return { ok: false, error: "Each amount must be zero or more." };
      const sum = entries.reduce((a, e) => a + e.value, 0);
      if (sum !== total) return { ok: false, error: `The amounts add up to ${sum / 100}, but the expense is ${total / 100}.` };
      return { ok: true, splits: entries.map((e) => ({ memberId: e.memberId, amount: e.value, input: e.value / 100 })) };
    }
    case "percent": {
      if (entries.some((e) => !(e.value >= 0))) return { ok: false, error: "Percentages must be zero or more." };
      const sum = entries.reduce((a, e) => a + e.value, 0);
      if (Math.abs(sum - 100) > 0.001) return { ok: false, error: `Percentages add up to ${round2(sum)}%, they must add up to 100%.` };
      const parts = allocate(total, entries.map((e) => e.value));
      return { ok: true, splits: entries.map((e, i) => ({ memberId: e.memberId, amount: parts[i], input: e.value })) };
    }
    case "shares": {
      if (entries.some((e) => !(e.value >= 0))) return { ok: false, error: "Shares must be zero or more." };
      if (entries.reduce((a, e) => a + e.value, 0) <= 0) return { ok: false, error: "At least one person needs a share." };
      const parts = allocate(total, entries.map((e) => e.value));
      return { ok: true, splits: entries.map((e, i) => ({ memberId: e.memberId, amount: parts[i], input: e.value })) };
    }
    default:
      return { ok: false, error: "Unknown split type." };
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
