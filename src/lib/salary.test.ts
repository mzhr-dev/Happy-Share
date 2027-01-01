import { describe, expect, it } from "vitest";
import { rateFor, salarySheet } from "./salary";
import { budgetLines, budgetTone, crossed, totalLimit } from "./budget";

describe("salaries", () => {
  const rates = [
    { fromMonth: "2026-11", amount: 50000 },
    { fromMonth: "2027-01", amount: 60000 },
  ];
  it("uses the newest salary set for that month or earlier", () => {
    expect(rateFor(rates, "2026-10")).toBeNull();
    expect(rateFor(rates, "2026-12")).toBe(50000);
    expect(rateFor(rates, "2027-05")).toBe(60000);
  });
  it("takes advances off and gives back what was spent for the office", () => {
    const s = salarySheet([{ fromMonth: "2027-01", amount: 60000 }], [
      { month: "2027-01", kind: "advance", amount: 10000 },
      { month: "2027-01", kind: "spent", amount: 4000 },
      { month: "2027-01", kind: "bonus", amount: 1000 },
      { month: "2027-01", kind: "deduction", amount: 500 },
      { month: "2027-01", kind: "paid", amount: 20000 },
    ], "2027-01");
    expect(s.left).toBe(60000 - 10000 + 4000 + 1000 - 500 - 20000);
    expect(s.carried).toBe(0);
  });
  it("carries unpaid months and too-big advances into the next month", () => {
    const entries = [
      { month: "2026-11", kind: "paid", amount: 50000 },
      { month: "2026-12", kind: "advance", amount: 70000 },
    ];
    expect(salarySheet(rates, entries, "2027-01")).toMatchObject({ carried: -20000, salary: 60000, left: 40000 });
    expect(salarySheet(rates, [], "2027-01").carried).toBe(100000);
  });
  it("leaves older months alone when something is added later", () => {
    expect(salarySheet(rates, [{ month: "2027-01", kind: "paid", amount: 999 }], "2026-11").left).toBe(50000);
  });
});

describe("home budget", () => {
  const limits = new Map([["food", 1000], ["rent", 5000]]);
  it("adds the categories up when there is no total", () => {
    expect(totalLimit(limits)).toBe(6000);
    expect(totalLimit(new Map([...limits, ["total", 9000]]))).toBe(9000);
    expect(totalLimit(new Map())).toBeNull();
  });
  it("puts the category closest to its limit first", () => {
    const lines = budgetLines(new Map([["rent", 1000], ["food", 900], ["other", 50]]), limits);
    expect(lines.map((l) => l.key)).toEqual(["food", "rent", "other"]);
  });
  it("says when a limit is near or passed, and only once", () => {
    expect([budgetTone(100, 1000), budgetTone(800, 1000), budgetTone(1000, 1000), budgetTone(1001, 1000), budgetTone(5, null)]).toEqual(["ok", "near", "near", "over", "none"]);
    expect(crossed(new Map([["food", 900]]), new Map([["food", 1100]]), limits)).toEqual(["food"]);
    expect(crossed(new Map([["food", 1100]]), new Map([["food", 1200]]), limits)).toEqual([]);
    expect(crossed(new Map([["food", 900]]), new Map([["food", 1100]]), new Map([["total", 1000]]))).toEqual(["total"]);
  });
});
