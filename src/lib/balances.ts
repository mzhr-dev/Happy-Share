// Who is owed, who owes, and the fewest payments to settle up.

export type ExpenseLike = {
  fromFund?: boolean;
  payers: { memberId: string; amount: number }[];
  splits: { memberId: string; amount: number }[];
};
export type SettlementLike = { fromMemberId: string; toMemberId: string; amount: number };
export type Transfer = { from: string; to: string; amount: number };

/**
 * Net balance per member, in paisa.
 * Positive = others owe this person. Negative = this person owes.
 * balance = (paid for expenses) − (their share of expenses) + (payments sent) − (payments received)
 * Old expenses paid from the (removed) group fund have no payer, so they are skipped.
 */
export function computeBalances(
  memberIds: string[],
  expenses: ExpenseLike[],
  settlements: SettlementLike[],
): Map<string, number> {
  const bal = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const add = (id: string, n: number) => bal.set(id, (bal.get(id) ?? 0) + n);
  for (const e of expenses) {
    if (e.fromFund) continue;
    for (const p of e.payers) add(p.memberId, p.amount);
    for (const s of e.splits) add(s.memberId, -s.amount);
  }
  for (const s of settlements) {
    add(s.fromMemberId, s.amount);
    add(s.toMemberId, -s.amount);
  }
  return bal;
}

/**
 * Suggest payments that bring everyone to zero, using few transfers:
 * repeatedly match the person who owes the most with the person owed the most.
 * (At most n−1 payments for n people with a non-zero balance.)
 */
export function simplifyDebts(balances: Map<string, number>): Transfer[] {
  const debtors = [...balances].filter(([, v]) => v < 0).map(([id, v]) => ({ id, amt: -v }));
  const creditors = [...balances].filter(([, v]) => v > 0).map(([id, v]) => ({ id, amt: v }));
  const out: Transfer[] = [];
  const byAmount = (a: { id: string; amt: number }, b: { id: string; amt: number }) =>
    b.amt - a.amt || a.id.localeCompare(b.id);
  while (debtors.length && creditors.length) {
    debtors.sort(byAmount);
    creditors.sort(byAmount);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.amt, c.amt);
    out.push({ from: d.id, to: c.id, amount });
    d.amt -= amount;
    c.amt -= amount;
    if (d.amt === 0) debtors.shift();
    if (c.amt === 0) creditors.shift();
  }
  return out;
}

/** What the database adds up per member (see memberTotals): all in paisa, old fund expenses left out. */
export type MemberTotals = {
  paid: Map<string, number>;
  share: Map<string, number>;
  sent: Map<string, number>;
  received: Map<string, number>;
};

/** The same balance as computeBalances, from per-member totals instead of every expense. */
export function balancesFromTotals(memberIds: string[], t: MemberTotals): Map<string, number> {
  const ids = new Set([...memberIds, ...t.paid.keys(), ...t.share.keys(), ...t.sent.keys(), ...t.received.keys()]);
  const g = (m: Map<string, number>, id: string) => m.get(id) ?? 0;
  return new Map([...ids].map((id) => [id, g(t.paid, id) - g(t.share, id) + g(t.sent, id) - g(t.received, id)]));
}
