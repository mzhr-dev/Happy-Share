import { notFound } from "next/navigation";
import { MonthNav } from "@/components/month-nav";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { budgetTone, TOTAL } from "@/lib/budget";
import { loadBudget } from "@/lib/budget-data";
import { formatMoney, toMajorString } from "@/lib/money";
import { viewerOf } from "@/lib/privacy";
import { canManage } from "@/lib/roles";
import { BudgetForm } from "./form";

export const metadata = { title: "Home budget" };

const BAR = { ok: "bg-credit-600", near: "bg-amber-500", over: "bg-debit-600", none: "bg-slate-300" };

/** A month of the home: what was spent against the budget, in total and per category. */
export default async function BudgetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "home") notFound();
  const canEdit = canManage(me.role);
  const d = await loadBudget(group, viewerOf(me), canEdit, (await searchParams).month);
  const m = (n: number) => formatMoney(n, d.currency);
  const { spent, limit } = d.total;
  const left = limit === null ? null : limit - spent;

  return (
    <>
      <PageHeader title={d.ownOnly ? "My spending" : "Home budget"} back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-24 pt-4 sm:px-6">
        <div>
          <MonthNav path={`/groups/${id}/budget`} month={d.month} thisMonth={d.thisMonth} />
          <section className="cover bg-cover">
            <div className="text-sm opacity-85">{left === null ? (d.ownOnly ? "Your part this month" : "Spent this month") : left < 0 ? "Over budget by" : "Left to spend"}</div>
            <div className="amount mt-1 text-[40px] font-extrabold leading-none">{m(left === null ? spent : Math.abs(left))}</div>
            {limit !== null && (
              <>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} />
                </div>
                <div className="mt-2 text-sm opacity-90">{m(spent)} spent of {m(limit)}</div>
              </>
            )}
          </section>
        </div>

        {d.lines.length === 0 ? (
          <EmptyState icon="🏠" title="Nothing spent this month">{canEdit && limit === null ? "Set a budget below, then add what the home spends." : "Expenses added to the group show up here."}</EmptyState>
        ) : (
          <section>
            <h2 className="mb-2 section-title">By category</h2>
            <ul className="card space-y-4 p-5">
              {d.lines.map((l) => {
                const tone = budgetTone(l.spent, l.limit);
                return (
                  <li key={l.key}>
                    <div className="flex items-baseline justify-between gap-3 text-[15px]">
                      <span className="truncate">{l.icon} {l.label}</span>
                      <span className="num shrink-0 font-semibold">{m(l.spent)}{l.limit !== null && <span className="font-normal text-slate-500"> of {m(l.limit)}</span>}</span>
                    </div>
                    {l.limit !== null && (
                      <>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-2 rounded-full ${BAR[tone]}`} style={{ width: `${Math.min(100, Math.max(l.spent ? 2 : 0, (l.spent / l.limit) * 100))}%` }} />
                        </div>
                        {tone === "over" && <p className="mt-1 text-[13px] font-medium text-debit-700">{m(l.spent - l.limit)} over</p>}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {canEdit && <BudgetForm groupId={id} currency={d.currency} values={{
              ...(d.totalSet !== null ? { [TOTAL]: toMajorString(d.totalSet) } : null),
              ...Object.fromEntries(d.lines.filter((l) => l.limit !== null).map((l) => [l.key, toMajorString(l.limit!)])),
            }} open={limit === null} />}
      </main>
    </>
  );
}
