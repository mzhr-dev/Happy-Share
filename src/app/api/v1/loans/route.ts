import { apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";
import { balanceFromSums } from "@/lib/loans";

export const dynamic = "force-dynamic";

/** Your loan people with the balance for each, as on the Loans page. */
export function GET() {
  return json(async () => {
    const user = await apiUser();
    const [people, sums] = await Promise.all([
      db.loanPerson.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } }),
      db.loanEntry.groupBy({ by: ["personId", "type"], where: { person: { ownerId: user.id } }, _sum: { amount: true } }),
    ]);
    const list = people
      .map((p) => ({ id: p.id, name: p.name, currency: p.currency, balance: balanceFromSums(sums.filter((s) => s.personId === p.id)) }))
      .sort((a, b) => Number(b.balance !== 0) - Number(a.balance !== 0) || Math.abs(b.balance) - Math.abs(a.balance));
    const totals: Record<string, { owed: number; owe: number }> = {};
    for (const p of list) {
      const t = (totals[p.currency] ??= { owed: 0, owe: 0 });
      if (p.balance > 0) t.owed += p.balance;
      else t.owe -= p.balance;
    }
    return { people: list, totals: Object.entries(totals).map(([currency, t]) => ({ currency, ...t })) };
  });
}
