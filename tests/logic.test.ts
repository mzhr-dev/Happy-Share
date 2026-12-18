import { describe, expect, it } from "vitest";
import { allocate, computeSplit } from "../src/lib/split";
import { computeBalances, simplifyDebts } from "../src/lib/balances";
import { formatMoney, toMinor, toMajorString } from "../src/lib/money";

describe("money", () => {
  it("parses amounts to paisa", () => {
    expect(toMinor("1,200")).toBe(120000);
    expect(toMinor("12.5")).toBe(1250);
    expect(toMinor("0.05")).toBe(5);
    expect(toMinor("-5")).toBeNull();
    expect(toMinor("1.234")).toBeNull();
    expect(toMinor("abc")).toBeNull();
    expect(toMinor("")).toBeNull();
  });
  it("formats", () => {
    expect(formatMoney(120000, "PKR")).toBe("Rs 1,200");
    expect(formatMoney(-120050, "PKR")).toBe("−Rs 1,200.50");
    expect(formatMoney(500, "USD", { signed: true })).toBe("+$ 5");
    expect(toMajorString(1250)).toBe("12.50");
  });
});

describe("split", () => {
  it("allocate always sums to total", () => {
    expect(allocate(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
    expect(allocate(100, [1, 2])).toEqual([33, 67]);
  });
  it("equal", () => {
    const r = computeSplit(10000, "equal", [{ memberId: "a", value: 0 }, { memberId: "b", value: 0 }, { memberId: "c", value: 0 }]);
    expect(r.ok && r.splits.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
  });
  it("exact must match total", () => {
    expect(computeSplit(1000, "exact", [{ memberId: "a", value: 600 }, { memberId: "b", value: 300 }]).ok).toBe(false);
    expect(computeSplit(1000, "exact", [{ memberId: "a", value: 600 }, { memberId: "b", value: 400 }]).ok).toBe(true);
  });
  it("percent must add to 100", () => {
    expect(computeSplit(1000, "percent", [{ memberId: "a", value: 50 }, { memberId: "b", value: 40 }]).ok).toBe(false);
    const r = computeSplit(1000, "percent", [{ memberId: "a", value: 70 }, { memberId: "b", value: 30 }]);
    expect(r.ok && r.splits.map((s) => s.amount)).toEqual([700, 300]);
  });
  it("shares", () => {
    const r = computeSplit(3000, "shares", [{ memberId: "a", value: 2 }, { memberId: "b", value: 1 }]);
    expect(r.ok && r.splits.map((s) => s.amount)).toEqual([2000, 1000]);
  });
  it("rejects bad input", () => {
    expect(computeSplit(0, "equal", [{ memberId: "a", value: 0 }]).ok).toBe(false);
    expect(computeSplit(100, "equal", []).ok).toBe(false);
    expect(computeSplit(100, "equal", [{ memberId: "a", value: 0 }, { memberId: "a", value: 0 }]).ok).toBe(false);
  });
});

describe("balances", () => {
  it("hostel example from the plan", () => {
    const expenses = [
      { payers: [{ memberId: "ali", amount: 300000 }], splits: ["ali", "bilal", "chand"].map((m) => ({ memberId: m, amount: 100000 })) },
      { payers: [{ memberId: "bilal", amount: 60000 }], splits: ["ali", "bilal", "chand"].map((m) => ({ memberId: m, amount: 20000 })) },
    ];
    const bal = computeBalances(["ali", "bilal", "chand"], expenses, []);
    expect(Object.fromEntries(bal)).toEqual({ ali: 180000, bilal: -60000, chand: -120000 });
    expect(simplifyDebts(bal)).toEqual([
      { from: "chand", to: "ali", amount: 120000 },
      { from: "bilal", to: "ali", amount: 60000 },
    ]);
    // after both pay, everyone is even
    const after = computeBalances(["ali", "bilal", "chand"], expenses, [
      { fromMemberId: "chand", toMemberId: "ali", amount: 120000 },
      { fromMemberId: "bilal", toMemberId: "ali", amount: 60000 },
    ]);
    expect([...after.values()].every((v) => v === 0)).toBe(true);
    expect(simplifyDebts(after)).toEqual([]);
  });
  it("settles any random group to zero in at most n-1 payments", () => {
    for (let t = 0; t < 200; t++) {
      const ids = Array.from({ length: 2 + (t % 9) }, (_, i) => `m${i}`);
      const bal = new Map(ids.map((id) => [id, 0]));
      for (let k = 0; k < 10; k++) {
        const a = ids[(t * 7 + k * 3) % ids.length];
        const b = ids[(t * 5 + k) % ids.length];
        const amt = ((t + 1) * (k + 3) * 97) % 50000;
        bal.set(a, bal.get(a)! + amt);
        bal.set(b, bal.get(b)! - amt);
      }
      const transfers = simplifyDebts(bal);
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, ids.length - 1));
      for (const tr of transfers) {
        expect(tr.amount).toBeGreaterThan(0);
        bal.set(tr.from, bal.get(tr.from)! + tr.amount);
        bal.set(tr.to, bal.get(tr.to)! - tr.amount);
      }
      expect([...bal.values()].every((v) => v === 0)).toBe(true);
    }
  });
});
