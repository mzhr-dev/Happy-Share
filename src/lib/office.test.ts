import { describe, expect, it } from "vitest";
import { commissionOf, dayLabel, earned, latestDays, ledgerDays, payHead, payLines, splitWords, ledgerTotals, monthlyCost, payTypeOf, payWords, staffParts, toPercent, type LedgerRow } from "./office";
import { salarySheet } from "./salary";
import { describeSchedule, nextOccurrence } from "./schedule";

const row = (r: Partial<LedgerRow>): LedgerRow => ({ id: "x", type: "expense", icon: "", title: "", sub: "", amount: 0, staff: 0, day: "2027-01-02", at: "1", path: null, ...r });

describe("office ledger", () => {
  it("divides the chosen percentage exactly", () => {
    expect(staffParts(10000, 30, ["a", "b", "c"]).map((p) => p.amount)).toEqual([1000, 1000, 1000]);
    expect(staffParts(10001, 50, ["a", "b", "c"]).reduce((a, p) => a + p.amount, 0)).toBe(5001);
    expect(staffParts(10000, 0, ["a"])).toEqual([]);
    expect(staffParts(10000, 50, [])).toEqual([]);
    expect(staffParts(10000, 100, ["a"])).toEqual([{ memberId: "a", amount: 10000 }]);
  });
  it("counts each amount once: staff parts and handed-over pay aren't office costs", () => {
    const sheet = salarySheet([{ fromMonth: "2027-01", amount: 50000 }], [
      { month: "2027-01", kind: "commission", amount: 2000 },
      { month: "2027-01", kind: "share", amount: 1000 },
      { month: "2027-01", kind: "paid", amount: 30000 },
    ], "2027-01");
    expect(earned(sheet)).toBe(52000);
    expect(sheet.left).toBe(50000 + 2000 - 1000 - 30000);
    const t = ledgerTotals([row({ type: "income", amount: 100000 }), row({ amount: 10000, staff: 1000 }), row({ type: "pay", amount: 30000 })], [sheet]);
    expect(t).toEqual({ income: 100000, expenses: 9000, staff: 1000, pay: 52000, left: 39000, toPay: 21000 });
  });
  it("carries commission and shares into the next month", () => {
    const s = salarySheet([], [{ month: "2026-12", kind: "commission", amount: 500 }, { month: "2026-12", kind: "share", amount: 200 }], "2027-01");
    expect(s).toMatchObject({ salary: null, carried: 300, left: 300 });
  });
  it("groups by day, newest first", () => {
    const d = ledgerDays([row({ amount: 5, day: "2027-01-01" }), row({ type: "income", amount: 9 }), row({ type: "pay", amount: 7 }), row({ amount: 4, staff: 1, at: "2" })]);
    expect(d.map((x) => [x.day, x.income, x.expenses, x.rows.length])).toEqual([["2027-01-02", 9, 4, 3], ["2027-01-01", 0, 5, 1]]);
    expect(d[0]!.rows[0]!.at).toBe("2");
  });
  it("goes on with whole earlier days, and says where the rest is", () => {
    const days = ledgerDays([row({ day: "2026-12-31" }), row({ day: "2026-12-31" }), row({ day: "2026-12-30" }), row({ day: "2026-11-02" })]);
    expect(latestDays(days, 3, false)).toEqual({ days: days.slice(0, 2), more: "2026-12" });
    expect(latestDays(days, 10, false)).toEqual({ days, more: null });
    expect(latestDays([], 10, false)).toEqual({ days: [], more: null });
  });
  it("takes every expense off what someone earned", () => {
    const s = salarySheet([], [
      { month: "2026-12", kind: "share", amount: 4000 },
      { month: "2027-01", kind: "earning", amount: 30000 },
      { month: "2027-01", kind: "share", amount: 1500 },
      { month: "2027-01", kind: "spent", amount: 200 },
      { month: "2027-01", kind: "repaid", amount: 1000 },
      { month: "2027-01", kind: "received", amount: 100 },
      { month: "2027-01", kind: "paid", amount: 5000 },
    ], "2027-01");
    expect(s.left).toBe(30000 - 4000 - 1500 + 200 + 1000 - 100 - 5000);
    expect(earned(s)).toBe(30000);
    const lines = payLines(s);
    expect(lines.reduce((a, l) => a + l.value, 0)).toBe(s.left);
    expect(lines[0]!.label).toBe("Earnings");
    expect([payHead(s, true), payHead({ ...s, left: -5 }, false)]).toEqual(["Still to get", "Owes the office"]);
  });
  it("says who shared an expense", () => {
    expect(splitWords(["You"], ["You", "Mia", "Oli"], null)).toBe("You paid, split between 3");
    expect(splitWords(["You"], ["Mia"], null)).toBe("You paid, for Mia");
    expect(splitWords(["Mia", "Oli"], ["You"], "€5")).toBe("2 people paid, your part €5");
  });
  it("knows how people are paid", () => {
    expect([payTypeOf(100, null), payTypeOf(0, 5), payTypeOf(100, 0), payTypeOf(null, null)]).toEqual(["salary", "commission", "both", "none"]);
    expect(payWords(120000, 5, "EUR")).toBe("€1,200 a month + 5% commission");
    expect(commissionOf(33333, 10)).toBe(3333);
    expect([toPercent("12.5"), toPercent("7,5%"), toPercent("101"), toPercent("x"), toPercent("")]).toEqual([12.5, 7.5, null, null, null]);
  });
  it("names days", () => {
    expect([dayLabel("2027-01-02", "2027-01-02"), dayLabel("2027-01-01", "2027-01-02"), dayLabel("2026-12-28", "2027-01-02")]).toEqual(["Today", "Yesterday", "Monday 28 Dec"]);
  });
  it("repeats daily too", () => {
    const d = new Date("2027-01-31T12:00:00Z");
    expect(nextOccurrence(d, "daily", null).toISOString()).toBe("2027-02-01T12:00:00.000Z");
    expect(describeSchedule("daily", null, d)).toBe("Every day");
    expect(monthlyCost([{ amount: 1000, frequency: "monthly", active: true }, { amount: 1200, frequency: "weekly", active: true }, { amount: 999, frequency: "daily", active: false }])).toBe(6200);
  });
});
