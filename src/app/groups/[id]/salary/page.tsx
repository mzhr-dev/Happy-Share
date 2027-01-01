import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MonthNav } from "@/components/month-nav";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { formatMoney } from "@/lib/money";
import { canManage } from "@/lib/roles";
import { loadSalaries } from "@/lib/salary-data";

export const metadata = { title: "Salaries" };

/** Everyone's salary for one month. Admins and managers only; staff go to their own. */
export default async function SalariesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office") notFound();
  if (!canManage(me.role)) redirect(`/groups/${id}/salary/${me.id}`);
  const d = await loadSalaries(group, (await searchParams).month);
  const m = (n: number) => formatMoney(n, d.currency);

  return (
    <>
      <PageHeader title="Salaries" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-4 sm:px-6">
        <MonthNav path={`/groups/${id}/salary`} month={d.month} thisMonth={d.thisMonth} />
        <section className="cover bg-cover">
          <div className="text-sm opacity-85">Left to pay</div>
          <div className="amount mt-1 text-[40px] font-extrabold leading-none">{m(d.totals.left)}</div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            {([["Salaries", d.totals.salary], ["Advances", d.totals.advance], ["Paid", d.totals.paid]] as const).map(([k, v]) => (
              <div key={k}>
                <dt className="opacity-85">{k}</dt>
                <dd className="num font-bold">{m(v)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <p className="mb-2 mt-6 text-sm text-slate-500">Tap a person to set their salary, pay them or add an advance. Everyone else sees only their own.</p>
        {d.people.length === 0 ? (
          <EmptyState icon="💼" title="No staff yet">Add people in Settings & people first.</EmptyState>
        ) : (
          <ul className="card divide-y divide-slate-100">
            {d.people.map((p) => (
              <li key={p.memberId}>
                <Link href={`/groups/${id}/salary/${p.memberId}?month=${d.month}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100">
                  <Avatar name={p.name} id={p.memberId} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {p.name}
                      {p.memberId === me.id && <span className="text-slate-400"> (you)</span>}
                      {!p.active && <span className="text-slate-400"> (left)</span>}
                    </div>
                    <div className="truncate text-[13px] text-slate-500">
                      {p.salary === null ? "No salary set" : `${m(p.salary)} a month`}
                      {p.advance ? `, ${m(p.advance)} advance` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    {p.salary === null && !p.left ? (
                      <span className="text-sm font-semibold text-credit-700">Set</span>
                    ) : p.left === 0 ? (
                      <span className="rounded-full bg-credit-50 px-2.5 py-1 text-xs font-semibold text-credit-800">✓ Paid</span>
                    ) : (
                      <>
                        <div className="text-[11px] text-slate-500">{p.left > 0 ? "to pay" : "taken ahead"}</div>
                        <div className={`num text-sm font-semibold ${p.left > 0 ? "text-ink" : "text-debit-700"}`}>{m(Math.abs(p.left))}</div>
                      </>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
