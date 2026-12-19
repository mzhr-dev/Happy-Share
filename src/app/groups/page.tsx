import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { Balance, EmptyState, Logo } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { balancesFromTotals } from "@/lib/balances";
import { db } from "@/lib/db";
import { memberTotals, withDueBills } from "@/lib/group-data";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Your groups" };

export default async function GroupsPage() {
  const user = await requireUser();
  // My groups, plus my own totals added up by the database (no need to load every expense).
  const memberships = await db.member.findMany({
    where: { userId: user.id, active: true },
    include: { group: { include: { _count: { select: { members: { where: { active: true } } } } } } },
    orderBy: { createdAt: "desc" },
  });
  const totals = await withDueBills(
    memberships.map((m) => m.groupId),
    () => memberTotals({ memberIds: memberships.map((m) => m.id) }),
  );

  const groups = memberships.map((m) => {
    const g = m.group;
    const mine = balancesFromTotals([m.id], totals).get(m.id) ?? 0;
    return { id: g.id, name: g.name, currency: g.currency, people: g._count.members, mine };
  });

  // Totals per currency (groups can use different currencies).
  const sums = new Map<string, { owed: number; owe: number }>();
  for (const g of groups) {
    const t = sums.get(g.currency) ?? { owed: 0, owe: 0 };
    if (g.mine > 0) t.owed += g.mine;
    else t.owe += -g.mine;
    sums.set(g.currency, t);
  }

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-28">
      <header className="flex items-center justify-between py-4">
        <Logo className="text-lg" />
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="hidden sm:inline">{user.name}</span>
          <UserButton />
        </div>
      </header>

      <h1 className="text-2xl font-bold tracking-tight">Salaam, {user.name.split(" ")[0]} 👋</h1>

      {groups.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[...sums].map(([cur, t]) => (
            <div key={cur} className="contents">
              <div className="card p-4">
                <div className="text-xs font-medium text-slate-500">You get back{sums.size > 1 ? ` (${cur})` : ""}</div>
                <div className={`amount mt-1 text-2xl font-extrabold ${t.owed ? "text-credit-700" : "text-slate-500"}`}>{formatMoney(t.owed, cur)}</div>
              </div>
              <div className="card p-4">
                <div className="text-xs font-medium text-slate-500">You owe{sums.size > 1 ? ` (${cur})` : ""}</div>
                <div className={`amount mt-1 text-2xl font-extrabold ${t.owe ? "text-debit-700" : "text-slate-500"}`}>{formatMoney(t.owe, cur)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-8 section-title">Your groups</h2>
      {groups.length === 0 ? (
        <EmptyState icon="👥" title="No groups yet">
          Create a group for your hostel room, class project, trip or business, then add the people who share expenses.
        </EmptyState>
      ) : (
        <ul className="space-y-2.5">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="card flex items-center gap-3 p-4 transition hover:border-credit-300">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-credit-50 text-lg font-bold text-credit-800">
                  {g.name[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{g.name}</div>
                  <div className="text-xs text-slate-500">{g.people} {g.people === 1 ? "person" : "people"}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">{g.mine > 0 ? "you get back" : g.mine < 0 ? "you owe" : "settled"}</div>
                  <Balance amount={g.mine} currency={g.currency} className="text-sm" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper to-transparent pb-5 pt-8">
        <div className="mx-auto max-w-2xl px-4">
          <Link href="/groups/new" className="btn-primary w-full py-3.5 text-base shadow-lg">+ New group</Link>
        </div>
      </div>
    </main>
  );
}
