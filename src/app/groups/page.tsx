import { GetAppBanner } from "@/components/get-app";
import { GettingStarted } from "@/components/getting-started";
import { TourLink, WelcomeTour } from "@/components/welcome-tour";
import { getOnboarding } from "@/lib/onboarding";
import { NotifyPrompt } from "@/components/notify-ui";
import Link from "next/link";
import { BottomAction, DesktopAction, HomeHeader } from "@/components/home-nav";
import { SwipeNav } from "@/components/swipe-nav";
import { GroupTile } from "@/components/icon-picker";
import { SampleDataButton } from "@/components/sample-data-button";
import { Balance, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { balancesFromTotals } from "@/lib/balances";
import { db } from "@/lib/db";
import { memberTotals, withDueBills } from "@/lib/group-data";
import { formatMoney } from "@/lib/money";

export const metadata = { title: "Your groups" };

export default async function GroupsPage() {
  const user = await requireUser();
  const [unread, start] = await Promise.all([db.notification.count({ where: { userId: user.id, readAt: null } }), getOnboarding(user.id)]);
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
    // An office has pay, not balances between people.
    const mine = g.kind === "office" ? 0 : balancesFromTotals([m.id], totals).get(m.id) ?? 0;
    return { id: g.id, name: g.name, icon: g.icon, currency: g.currency, people: g._count.members, mine, office: g.kind === "office" };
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
      <HomeHeader userName={user.name} active="groups" unread={unread} />

      <SwipeNav right="/loans">
      <main className="mx-auto max-w-5xl px-4 pb-32 pt-8 sm:px-6 lg:pt-12">
        <GetAppBanner />
        <NotifyPrompt />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight sm:text-[36px]">Hi, {user.name.split(" ")[0]}</h1>

          {groups.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:w-[420px]">
              {[...sums].map(([cur, t]) => (
                <div key={cur} className="contents">
                  <div className="card min-w-0 px-4 py-4 sm:px-5">
                    <div className="text-sm text-slate-500">You get back{sums.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[clamp(1.15rem,6vw,1.625rem)] font-semibold [overflow-wrap:anywhere] ${t.owed ? "text-credit-700" : "text-slate-400"}`}>{formatMoney(t.owed, cur)}</div>
                  </div>
                  <div className="card min-w-0 px-4 py-4 sm:px-5">
                    <div className="text-sm text-slate-500">You owe{sums.size > 1 ? ` (${cur})` : ""}</div>
                    <div className={`amount mt-1 text-[clamp(1.15rem,6vw,1.625rem)] font-semibold [overflow-wrap:anywhere] ${t.owe ? "text-debit-700" : "text-slate-400"}`}>{formatMoney(t.owe, cur)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {start.steps && <GettingStarted steps={start.steps} groupId={start.groupId} />}

        <div className="mb-3 mt-10 flex items-center justify-between gap-3">
          <h2 className="section-title">Your groups</h2>
          <DesktopAction href="/groups/new">New group</DesktopAction>
        </div>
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
              <li key={g.id} className="min-w-0">
                <Link
                  href={`/groups/${g.id}`}
                  className="card flex items-center gap-3 p-4 transition sm:gap-4 sm:p-5 duration-200 hover:-translate-y-0.5 hover:border-credit-700 hover:shadow-[0_10px_24px_rgb(15_36_18/0.08)] active:translate-y-0"
                >
                  <GroupTile name={g.name} icon={g.icon} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[17px] font-semibold">{g.name}</div>
                    <div className="text-sm text-slate-500">{g.people} {g.people === 1 ? "person" : "people"}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    {g.office && !g.mine ? <div className="text-sm text-slate-500">Office</div> : <>
                    <div className="text-xs text-slate-500">{g.mine > 0 ? "you get back" : g.mine < 0 ? "you owe" : "settled"}</div>
                    <Balance amount={g.mine} currency={g.currency} className="text-[15px]" /></>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-12 text-center text-sm text-slate-500">
          <Link href="/account" className="hover:text-ink">Your account</Link>
          <span className="mx-2 text-slate-300">·</span>
          <TourLink />
        </p>
      </main>
      </SwipeNav>

      <BottomAction href="/groups/new">New group</BottomAction>
      <WelcomeTour startOpen={start.tour} />
    </>
  );
}
