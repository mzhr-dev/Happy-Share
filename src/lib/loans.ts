/** Personal loans: what one person and I owe each other, outside any group. */

export type LoanType = "gave" | "got";
export type LoanLine = { type: string; amount: number };

/** Above zero: they owe me. Below zero: I owe them. */
export function loanBalance(entries: LoanLine[]): number {
  let total = 0;
  for (const e of entries) total += e.type === "gave" ? e.amount : -e.amount;
  return total;
}

/** Sums worked out by the database: { gave, got } per person. */
export function balanceFromSums(sums: { type: string; _sum: { amount: number | null } }[]): number {
  return loanBalance(sums.map((s) => ({ type: s.type, amount: s._sum.amount ?? 0 })));
}

/** Plain words for a balance, from my side. */
export function loanStatus(balance: number, name: string): string {
  if (balance > 0) return `${name} owes you`;
  if (balance < 0) return `You owe ${name}`;
  return "All settled";
}
