import { describe, expect, it } from "vitest";
import { allocate, computeSplit } from "../src/lib/split";
import { balancesFromTotals, computeBalances, simplifyDebts } from "../src/lib/balances";
import { formatMoney, toMinor, toMajorString } from "../src/lib/money";
import { atNoonUTC, firstDueFrom, isDue, nextOccurrence } from "../src/lib/schedule";
import { buildMonthReport, parseMonth, reportText, shiftMonth } from "../src/lib/report";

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
    expect(formatMoney(500, "USD", { signed: true })).toBe("+$5");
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


describe("repeating bill dates", () => {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  it("monthly keeps the day, and the 31st falls on the last day of short months", () => {
    let d = atNoonUTC(2026, 0, 31);
    const seen = [];
    for (let i = 0; i < 4; i++) { d = nextOccurrence(d, "monthly", 31); seen.push(iso(d)); }
    expect(seen).toEqual(["2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
    expect(iso(nextOccurrence(atNoonUTC(2028, 0, 30), "monthly", 30))).toBe("2028-02-29");
    expect(iso(nextOccurrence(atNoonUTC(2026, 11, 1), "monthly", 1))).toBe("2027-01-01");
  });
  it("weekly adds 7 days", () => {
    expect(iso(nextOccurrence(atNoonUTC(2026, 11, 28), "weekly", null))).toBe("2027-01-04");
  });
  it("is due from the start of its day", () => {
    const bill = atNoonUTC(2026, 5, 1);
    expect(isDue(bill, new Date("2026-05-31T23:59:00Z"))).toBe(false);
    expect(isDue(bill, new Date("2026-06-01T00:00:00Z"))).toBe(true);
  });
  it("resuming skips missed dates", () => {
    const d = firstDueFrom(atNoonUTC(2026, 0, 5), "monthly", 5, new Date("2026-04-10T08:00:00Z"));
    expect(iso(d)).toBe("2026-05-05");
    expect(iso(firstDueFrom(atNoonUTC(2026, 3, 10), "monthly", 10, new Date("2026-04-10T08:00:00Z")))).toBe("2026-04-10");
  });
});

describe("old group-fund expenses", () => {
  it("don't create debts between people", () => {
    const ids = ["ali", "bilal", "chand"];
    const fundExpense = { fromFund: true, payers: [], splits: ids.map((memberId) => ({ memberId, amount: 150000 })) };
    const personal = { payers: [{ memberId: "ali", amount: 90000 }], splits: ids.map((memberId) => ({ memberId, amount: 30000 })) };
    const bal = computeBalances(ids, [fundExpense, personal], []);
    expect(Object.fromEntries(bal)).toEqual({ ali: 60000, bilal: -30000, chand: -30000 });
  });
});

describe("monthly report", () => {
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  const expenses = [
    { description: "Rent", amount: 3000000, category: "rent", date: d("2026-12-01"),
      payers: [{ memberId: "ali", amount: 3000000 }], splits: [{ memberId: "ali", amount: 1500000 }, { memberId: "bilal", amount: 1500000 }] },
    { description: "Groceries", amount: 600000, category: "food", date: d("2026-12-20"),
      payers: [{ memberId: "bilal", amount: 600000 }], splits: [{ memberId: "ali", amount: 300000 }, { memberId: "bilal", amount: 300000 }] },
    { description: "Old", amount: 99900, category: "food", date: d("2026-11-30"),
      payers: [{ memberId: "bilal", amount: 99900 }], splits: [{ memberId: "bilal", amount: 99900 }] },
  ];
  const r = buildMonthReport("2026-12", ["ali", "bilal", "chand"], expenses,
    [{ date: d("2026-12-25"), amount: 500000 }]);
  it("only counts that month", () => {
    expect(r.count).toBe(2);
    expect(r.total).toBe(3600000);
    expect(r.categories.map((c) => [c.key, c.amount, c.percent])).toEqual([["rent", 3000000, 83], ["food", 600000, 17]]);
    expect(r.people).toEqual([
      { memberId: "ali", paid: 3000000, share: 1800000 },
      { memberId: "bilal", paid: 600000, share: 1800000 },
    ]);
    expect([r.settledTotal, r.settledCount]).toEqual([500000, 1]);
  });
  it("months move across years, and bad input is rejected", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("x")).toBeNull();
  });
  it("makes a WhatsApp summary", () => {
    const text = reportText(r, {
      groupName: "Room 12", currency: "PKR", nameOf: (id) => id[0].toUpperCase() + id.slice(1),
      transfers: [{ from: "bilal", to: "ali", amount: 1500000 }], link: "https://example.test/groups/1",
    });
    expect(text).toContain("Total spent: *Rs 36,000* (2 expenses)");
    expect(text).toContain("🏠 Rent: Rs 30,000 (83%)");
    expect(text).toContain("• Ali: Rs 18,000 (paid Rs 30,000)");
    expect(text).toContain("Bilal → Ali: Rs 15,000");
    expect(text).not.toContain("Fund");
  });
});

describe("balances from database totals", () => {
  it("match balances worked out from every expense", () => {
    const ids = ["a", "b", "c"];
    const expenses = [
      { payers: [{ memberId: "a", amount: 900 }], splits: [{ memberId: "a", amount: 300 }, { memberId: "b", amount: 300 }, { memberId: "c", amount: 300 }] },
      { payers: [{ memberId: "b", amount: 400 }, { memberId: "c", amount: 200 }], splits: [{ memberId: "a", amount: 600 }] },
      { fromFund: true, payers: [], splits: [{ memberId: "c", amount: 999 }] },
    ];
    const settlements = [{ fromMemberId: "b", toMemberId: "a", amount: 100 }];
    const sum = (rows: { memberId: string; amount: number }[]) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(r.memberId, (m.get(r.memberId) ?? 0) + r.amount);
      return m;
    };
    const real = expenses.filter((e) => !e.fromFund);
    const totals = {
      paid: sum(real.flatMap((e) => e.payers)),
      share: sum(real.flatMap((e) => e.splits)),
      sent: sum(settlements.map((s) => ({ memberId: s.fromMemberId, amount: s.amount }))),
      received: sum(settlements.map((s) => ({ memberId: s.toMemberId, amount: s.amount }))),
    };
    expect(Object.fromEntries(balancesFromTotals(ids, totals))).toEqual(Object.fromEntries(computeBalances(ids, expenses, settlements)));
  });
});

describe("category guess", () => {
  it("guesses from common words", async () => {
    const { guessCategory } = await import("../src/lib/categories");
    expect(guessCategory("Electricity bill")).toBe("utilities");
    expect(guessCategory("Groceries from the supermarket")).toBe("food");
    expect(guessCategory("December rent")).toBe("rent");
    expect(guessCategory("Uber to the airport")).toBe("transport");
    expect(guessCategory("Home wifi")).toBe("internet");
    expect(guessCategory("Something random")).toBeNull();
  });
});
