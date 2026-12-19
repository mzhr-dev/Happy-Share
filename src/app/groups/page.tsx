import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { SampleDataButton } from "@/components/sample-data-button";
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
    <>
      <header className="sticky top-0 z-20 border-b border-rule bg-sheet/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo className="text-lg" />
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <span className="hidden sm:inline">{user.name}</span>
            <UserButton>
              <UserButton.MenuItems>
                <UserButton.Link
                  label="Account and privacy"
                  href="/account"
                  labelIcon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /></svg>}
                />
              </UserButton.MenuItems>
            </UserButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-32 pt-8 sm:px-6 lg:pt-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight sm:text-[36px]">Hi, {user.name.split(" ")[0]}</h1>

          {groups.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:w-[420px]">
              {[...sums].map(([cur, t]) => (
                <div key={cur} className="contents">
                  <div className="card px-5 py-4">
                    <div className="text-sm text-slate-500">You get back{sums.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[26px] font-semibold ${t.owed ? "text-credit-700" : "text-slate-400"}`}>{formatMoney(t.owed, cur)}</div>
                  </div>
                  <div className="card px-5 py-4">
                    <div className="text-sm text-slate-500">You owe{sums.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[26px] font-semibold ${t.owe ? "text-debit-700" : "text-slate-400"}`}>{formatMoney(t.owe, cur)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <h2 className="mb-3 mt-10 section-title">Your groups</h2>
        {groups.length === 0 ? (
          <>
            <EmptyState icon="👥" title="No groups yet">
              Make one for your flat, a trip or your team, then add the people who share costs.
            </EmptyState>
            <div className="mx-auto mt-4 max-w-xs text-center">
              <p className="mb-2 text-sm text-slate-500">Or look around first with made-up expenses:</p>
              <SampleDataButton />
            </div>
          </>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="card flex items-center gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-credit-700 hover:shadow-[0_10px_24px_rgb(15_36_18/0.08)] active:translate-y-0"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-credit-50 text-lg font-semibold text-credit-800">
                    {g.name[0]?.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[17px] font-semibold">{g.name}</div>
                    <div className="text-sm text-slate-500">{g.people} {g.people === 1 ? "person" : "people"}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">{g.mine > 0 ? "you get back" : g.mine < 0 ? "you owe" : "settled"}</div>
                    <Balance amount={g.mine} currency={g.currency} className="text-[15px]" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-12 text-center text-sm text-slate-500">
          <Link href="/account" className="hover:text-ink">Account and privacy</Link>
        </p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper/95 to-transparent pb-5 pt-8 lg:inset-x-auto lg:right-8 lg:bottom-8 lg:bg-none lg:p-0">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:p-0">
          <Link href="/groups/new" className="btn-primary w-full py-4 text-[17px] shadow-[0_8px_24px_rgb(16_138_0/0.3)] lg:px-7">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            New group
          </Link>
        </div>
      </div>
    </>
  );
}
