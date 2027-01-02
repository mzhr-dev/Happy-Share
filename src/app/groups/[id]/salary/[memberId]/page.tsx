import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteSalaryEntry } from "@/app/actions/salary";
import { ConfirmButton } from "@/components/confirm-button";
import { MonthNav } from "@/components/month-nav";
import { OfficeShell } from "@/components/office/shell";
import { SharedExpenses } from "@/components/office/shared-book";
import { PageHeader } from "@/components/ui";
import { chatUnread } from "@/lib/chat-data";
import { db } from "@/lib/db";
import { payWords } from "@/lib/office";
import { requireMembership } from "@/lib/access";
import { formatMoney, toMajorString } from "@/lib/money";
import { monthLabel } from "@/lib/report";
import { canManage } from "@/lib/roles";
import { isSalaryKind, SALARY_KIND_KEYS, SALARY_KINDS } from "@/lib/salary";
import { loadSalaryPerson } from "@/lib/salary-data";
import { EntryForm } from "./forms";

export const metadata = { title: "Pay" };

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** One person's salary for a month, worked out like a payslip. Your own, or anyone's for admins and managers. */
export default async function SalaryPage({ params, searchParams }: { params: Promise<{ id: string; memberId: string }>; searchParams: Promise<{ month?: string }> }) {
  const { id, memberId } = await params;
  const { member: me, group } = await requireMembership(id);
  const manages = canManage(me.role);
  if (group.kind !== "office" || (!manages && memberId !== me.id)) notFound();
  const d = await loadSalaryPerson(group, memberId, me, manages, (await searchParams).month);
  if (!d) notFound();
  const m = (n: number) => formatMoney(n, d.currency);
  const s = d.sheet;
  const lines = [
    { label: "Salary", value: s.salary ?? 0, show: !!s.salary },
    { label: s.carried > 0 ? "Unpaid from earlier months" : "Taken ahead in earlier months", value: s.carried, show: s.carried !== 0 },
    ...SALARY_KIND_KEYS.map((k) => ({ label: SALARY_KINDS[k].label, value: SALARY_KINDS[k].sign * s[k], show: s[k] > 0 })),
  ].filter((l) => l.show);

  const body = (
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-24 pt-4 sm:px-6">
        <div>
          <MonthNav path={`/groups/${id}/salary/${memberId}`} month={d.month} thisMonth={d.thisMonth} />
          <section className="card p-5">
            <div className="text-[15px] text-slate-600">{s.left < 0 ? "Taken more than earned" : s.left === 0 && s.paid ? "All paid" : d.isMe && !manages ? "Still to get" : "Left to pay"}</div>
            <div className={`amount mt-1 text-[40px] font-semibold leading-none ${s.left < 0 ? "text-debit-700" : "text-ink"}`}>{m(Math.abs(s.left))}</div>
            <dl className="mt-5 space-y-2 border-t border-rule pt-4 text-[15px]">
              {lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{l.label}</dt>
                  <dd className="num font-semibold">{l.value < 0 ? `− ${m(-l.value)}` : m(l.value)}</dd>
                </div>
              ))}
            </dl>
            {!s.salary && d.member.percent === null && lines.length === 0 && <p className="text-sm text-slate-500">{manages ? "No pay set yet." : "An admin or manager hasn't set your pay yet."}</p>}
            {(manages || s.salary || d.member.percent !== null) && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-[15px]">
                <span className="min-w-0"><span className="block font-medium">{payWords(s.salary, d.member.percent, d.currency)}</span>{d.member.job && <span className="block truncate text-[13px] text-slate-500">{d.member.job}</span>}</span>
                {manages && <Link href={`/groups/${id}/salary/${memberId}/edit`} className="shrink-0 text-sm font-semibold text-credit-700">{s.salary || d.member.percent !== null ? "Change pay" : "Set pay"}</Link>}
              </div>
            )}
          </section>
        </div>

        {d.shared && <SharedExpenses b={d.shared} groupId={id} memberId={memberId} currency={d.currency} isMe={d.isMe} meId={me.id} />}

        <EntryForm key={`${d.month}-${s.left}`} groupId={id} memberId={memberId} month={d.month} currency={d.currency} manages={manages} left={s.left > 0 ? toMajorString(s.left) : ""} name={d.isMe ? "you" : d.member.name} />

        {d.waiting.length > 0 && (
          <section>
            <h2 className="mb-2 section-title">Waiting for approval</h2>
            <ul className="card divide-y divide-slate-100">
              {d.waiting.map((w) => (
                <li key={w.id}>
                  <Link href={`/groups/${id}/approvals`} className="flex items-center gap-3 px-4 py-3 text-[15px] transition hover:bg-slate-50">
                    <span aria-hidden="true">⏳</span>
                    <span className="min-w-0 flex-1 truncate">{w.summary}</span>
                    <span className="text-slate-400" aria-hidden="true">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="mb-2 section-title">In {monthLabel(d.month)}</h2>
          {d.entries.length === 0 ? (
            <p className="card px-4 py-5 text-center text-[15px] text-slate-600">Nothing added or taken off yet.</p>
          ) : (
            <ul className="card divide-y divide-slate-100">
              {d.entries.map((e) => {
                const k = isSalaryKind(e.kind) ? SALARY_KINDS[e.kind] : null;
                const inner = (
                  <>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-xl" aria-hidden="true">{k?.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{k?.label ?? e.kind}</div>
                      <div className="truncate text-[13px] text-slate-500">{shortDate(e.date)}{e.note ? `: ${e.note}` : ""}</div>
                    </div>
                    <span className={`num text-sm font-semibold ${k && k.sign > 0 ? "text-credit-700" : ""}`}>{k && k.sign < 0 ? "− " : "+ "}{m(e.amount)}</span>
                  </>
                );
                if (e.path) return <li key={e.kind + e.id}><Link href={e.path} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">{inner}</Link></li>;
                return (
                  <li key={e.kind + e.id} className="flex items-center gap-3 px-4 py-3">
                    {inner}
                    {manages && !e.auto && (
                      <ConfirmButton action={deleteSalaryEntry.bind(null, id, e.id)} message={`Delete this ${k?.short.toLowerCase() ?? "entry"} of ${m(e.amount)}?`} confirmLabel="Delete" label="Delete" className="-m-1 rounded-lg p-2.5 text-slate-400 hover:bg-debit-50 hover:text-debit-700">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
                      </ConfirmButton>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
  );
  if (!manages) return <OfficeShell id={id} group={group} me={me} tab="pay" manages={false} unread={await chatUnread(id, me.id)} waiting={await db.changeRequest.count({ where: { groupId: id, status: "pending", memberId: me.id } })}>{body}</OfficeShell>;
  return (
    <>
      <PageHeader title={d.isMe ? "My pay" : d.member.name} back={`/groups/${id}/salary?month=${d.month}`} subtitle={group.name} />
      {body}
    </>
  );
}
