import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MonthNav } from "@/components/month-nav";
import { OfficeShell } from "@/components/office/shell";
import { Avatar } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { chatUnread } from "@/lib/chat-data";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { sharedWords, staffLine } from "@/lib/office";
import { canManage, roleLabel } from "@/lib/roles";
import { loadSalaries } from "@/lib/salary-data";

export const metadata = { title: "Staff" };

/** Everyone who works here, what they earn and what's still to pay. Admins and managers only; staff go to their own. */
export default async function StaffPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office") notFound();
  if (!canManage(me.role)) redirect(`/groups/${id}/salary/${me.id}`);
  const [d, unread, waiting] = await Promise.all([
    loadSalaries(group, (await searchParams).month),
    chatUnread(id, me.id),
    db.changeRequest.count({ where: { groupId: id, status: "pending" } }),
  ]);
  const m = (n: number) => formatMoney(n, d.currency);

  return (
    <OfficeShell id={id} group={group} me={me} tab="staff" manages unread={unread} waiting={waiting} actions={[{ href: `/groups/${id}/salary/new`, label: "Add staff" }]}>
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-5 sm:px-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10 lg:pt-8">
        <aside className="lg:sticky lg:top-36 lg:order-2">
          <MonthNav path={`/groups/${id}/salary`} month={d.month} thisMonth={d.thisMonth} />
          <section className="card p-5 sm:p-6">
            <div className="text-[15px] text-slate-600">Still to hand over</div>
            <div className="amount mt-1 text-[42px] font-semibold leading-none">{m(d.totals.left)}</div>
            <dl className="mt-5 space-y-2 border-t border-rule pt-4 text-[15px]">
              {([["Earned this month", d.totals.earned], ["Advances taken", d.totals.advance], ["Already paid", d.totals.paid]] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-slate-600">{k}</dt><dd className="num font-semibold">{m(v)}</dd></div>
              ))}
            </dl>
          </section>
        </aside>
        <ul className="card mt-5 divide-y divide-slate-100 overflow-hidden lg:order-1 lg:mt-0">
          {d.people.map((p) => {
            const unset = !p.salary && p.percent === null;
            return (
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
                      {staffLine(p, roleLabel(p.role), d.currency)}
                    </div>
                    {!!p.shared && <div className={`truncate text-[13px] font-medium ${p.shared < 0 ? "text-debit-700" : "text-credit-700"}`}>{sharedWords(p.shared, d.currency)}</div>}
                  </div>
                  <div className="shrink-0 text-right">
                    {p.left === 0 ? (
                      unset ? null : <span className="text-[13px] font-semibold text-credit-700">{p.paid ? "✓ Paid" : "Nothing to pay"}</span>
                    ) : (
                      <>
                        <div className={`num text-[15px] font-semibold ${p.left > 0 ? "text-ink" : "text-debit-700"}`}>{m(Math.abs(p.left))}</div>
                        <div className="text-[12px] text-slate-500">{p.left > 0 ? "to pay" : "taken ahead"}</div>
                      </>
                    )}
                  </div>
                  <span className="text-slate-400" aria-hidden="true">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </OfficeShell>
  );
}
