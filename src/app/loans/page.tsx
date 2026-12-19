import { GetAppBanner } from "@/components/get-app";
import Link from "next/link";
import { BottomAction, DesktopAction, HomeHeader } from "@/components/home-nav";
import { SwipeNav } from "@/components/swipe-nav";
import { Avatar, Balance, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { balanceFromSums, loanStatus } from "@/lib/loans";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Loans" };

export default async function LoansPage() {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  // The people, plus what I gave and got per person, added up by the database.
  const [people, sums] = await Promise.all([
    db.loanPerson.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } }),
    db.loanEntry.groupBy({ by: ["personId", "type"], where: { person: { ownerId: user.id } }, _sum: { amount: true } }),
  ]);
  const list = people
    .map((p) => ({ ...p, balance: balanceFromSums(sums.filter((s) => s.personId === p.id)) }))
    // Open loans first, biggest first; settled people at the end.
    .sort((a, b) => Number(b.balance !== 0) - Number(a.balance !== 0) || Math.abs(b.balance) - Math.abs(a.balance));

  const totals = new Map<string, { owed: number; owe: number }>();
  for (const p of list) {
    const t = totals.get(p.currency) ?? { owed: 0, owe: 0 };
    if (p.balance > 0) t.owed += p.balance;
    else t.owe -= p.balance;
    totals.set(p.currency, t);
  }

  return (
    <>
      <HomeHeader userName={user.name} active="loans" unread={unread} />
      <SwipeNav left="/groups">
      <main className="mx-auto max-w-5xl px-4 pb-32 pt-8 sm:px-6 lg:pt-12">
        <GetAppBanner />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-[30px] font-semibold leading-tight tracking-tight sm:text-[36px]">Loans</h1>
            <p className="mt-1 max-w-md text-[15px] text-slate-600">Money you lent to someone or borrowed from them, kept apart from your groups. Only you can see this.</p>
          </div>
          {list.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:w-[420px]">
              {[...totals].map(([cur, t]) => (
                <div key={cur} className="contents">
                  <div className="card min-w-0 px-4 py-4 sm:px-5">
                    <div className="text-sm text-slate-500">You&apos;ll get{totals.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[clamp(1.15rem,6vw,1.625rem)] font-semibold [overflow-wrap:anywhere] ${t.owed ? "text-credit-700" : "text-slate-400"}`}>{formatMoney(t.owed, cur)}</div>
                  </div>
                  <div className="card min-w-0 px-4 py-4 sm:px-5">
                    <div className="text-sm text-slate-500">You&apos;ll give{totals.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[clamp(1.15rem,6vw,1.625rem)] font-semibold [overflow-wrap:anywhere] ${t.owe ? "text-debit-700" : "text-slate-400"}`}>{formatMoney(t.owe, cur)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mb-3 mt-10 flex items-center justify-between gap-3">
          <h2 className="section-title">People</h2>
          <DesktopAction href="/loans/new">Add person</DesktopAction>
        </div>
        {list.length === 0 ? (
          <EmptyState icon="🤝" title="No loans yet">
            Lent a friend some cash, or borrowed from family? Add the person and the amount, and Paynest keeps the running total.
          </EmptyState>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/loans/${p.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-paper">
                  <Avatar name={p.name} id={p.id} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-[13px] text-slate-500">{p.balance > 0 ? "owes you" : p.balance < 0 ? "you owe" : loanStatus(0, p.name)}</div>
                  </div>
                  <Balance amount={p.balance} currency={p.currency} className="text-[15px]" />
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-slate-300" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      </SwipeNav>
      <BottomAction href="/loans/new">Add person</BottomAction>
    </>
  );
}
