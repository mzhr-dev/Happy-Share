import { describe, expect, it } from "vitest";
import { buildStatement, parsePeriod, statementText } from "./statement";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const base = { groupName: "Flat", currency: "USD", memberId: "me", memberName: "Sam", period: "2026-12", nameOf: (id: string) => ({ maya: "Maya", leo: "Leo" })[id] ?? "?", balanceNow: 500 };

describe("member statement", () => {
  it("adds up shares, payments and the balance", () => {
    const s = buildStatement({
      ...base,
      expenses: [
        { id: "e1", description: "Rent", amount: 3000, category: "rent", date: d("2026-12-02"), payers: [{ memberId: "me", amount: 3000 }], splits: [{ memberId: "me", amount: 1000 }, { memberId: "maya", amount: 2000 }] },
        { id: "e2", description: "Food", amount: 900, category: "food", date: d("2026-12-01"), payers: [{ memberId: "maya", amount: 900 }], splits: [{ memberId: "me", amount: 300 }, { memberId: "maya", amount: 600 }] },
        { id: "e3", description: "Other", amount: 100, category: "food", date: d("2026-12-01"), payers: [{ memberId: "maya", amount: 100 }], splits: [{ memberId: "maya", amount: 100 }] },
        { id: "e4", description: "Fund", amount: 100, category: "food", date: d("2026-12-01"), fromFund: true, payers: [], splits: [{ memberId: "me", amount: 100 }] },
      ],
      settlements: [
        { id: "s1", date: d("2026-12-05"), amount: 400, fromMemberId: "leo", toMemberId: "me", note: null },
        { id: "s2", date: d("2026-12-06"), amount: 50, fromMemberId: "me", toMemberId: "maya", note: "cash" },
        { id: "s3", date: d("2026-12-06"), amount: 70, fromMemberId: "leo", toMemberId: "maya", note: null },
      ],
    });
    expect(s.lines.map((l) => l.id)).toEqual(["e2", "e1", "s1", "s2"]);
    expect(s.totals).toEqual({ share: 1300, paid: 3000, sent: 50, got: 400, net: 3000 - 1300 + 50 - 400 });
    expect(statementText(s)).toContain("Balance now: Sam gets back");
  });

  it("reads the period", () => {
    expect(parsePeriod("all", "2026-12")).toBe("all");
    expect(parsePeriod("2026-11", "2026-12")).toBe("2026-11");
    expect(parsePeriod("2027-01", "2026-12")).toBe("2026-12");
    expect(parsePeriod("junk", "2026-12")).toBe("2026-12");
  });
});
