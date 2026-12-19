import { describe, expect, it } from "vitest";
import { balanceFromSums, loanBalance, loanStatus } from "./loans";

describe("personal loans", () => {
  it("adds what I gave and takes off what I got", () => {
    expect(loanBalance([])).toBe(0);
    expect(loanBalance([{ type: "gave", amount: 5000 }, { type: "got", amount: 2000 }])).toBe(3000);
    expect(loanBalance([{ type: "got", amount: 1000 }])).toBe(-1000);
  });

  it("works from database sums", () => {
    expect(balanceFromSums([{ type: "gave", _sum: { amount: 700 } }, { type: "got", _sum: { amount: null } }])).toBe(700);
  });

  it("says who owes whom", () => {
    expect(loanStatus(10, "Ali")).toBe("Ali owes you");
    expect(loanStatus(-10, "Ali")).toBe("You owe Ali");
    expect(loanStatus(0, "Ali")).toBe("All settled");
  });
});
