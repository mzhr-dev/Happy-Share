import Link from "next/link";
import { notFound } from "next/navigation";
import { pauseRecurringBill, resumeRecurringBill, stopRecurringBill } from "@/app/actions/recurring";
import { ConfirmButton } from "@/components/confirm-button";
import { OfficeShell } from "@/components/office/shell";
import { EmptyState } from "@/components/ui";
import type { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { chatUnread } from "@/lib/chat-data";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { monthlyCost } from "@/lib/office";
import { addDueBills, type BillPayer } from "@/lib/recurring";
import { canManage } from "@/lib/roles";
import { describeSchedule } from "@/lib/schedule";

type Membership = Awaited<ReturnType<typeof requireMembership>>;
const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** An office's fixed costs: what repeats, when it's next written down, and what it comes to a month. */
export async function OfficeRepeating({ member: me, group }: Pick<Membership, "member" | "group">) {
  const id = group.id;
  if (!canManage(me.role)) notFound();
  await addDueBills([id]);
  const [bills, members, unread, waiting] = await Promise.all([
    db.recurringBill.findMany({ where: { groupId: id }, orderBy: [{ active: "desc" }, { nextDate: "asc" }] }),
    db.member.findMany({ where: { groupId: id }, select: { id: true, name: true } }),
    chatUnread(id, me.id),
    db.changeRequest.count({ where: { groupId: id, status: "pending" } }),
  ]);
  const name = (mid: string) => (mid === me.id ? "you" : members.find((m) => m.id === mid)?.name ?? "someone");
  const on = bills.filter((b) => b.active);
  return (
    <OfficeShell id={id} group={group} me={me} tab="repeating" manages unread={unread} waiting={waiting} actions={[{ href: `/groups/${id}/expenses/new?repeat=monthly`, label: "Repeating expense" }]}>
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-5 sm:px-6 lg:pt-8">
        {bills.length === 0 ? (
          <EmptyState icon="🔁" title="Nothing repeats yet">Add rent, internet or cleaning once. Paynest writes it in the ledger on its day, every day, week or month.</EmptyState>
        ) : (
          <>
            <p className="mb-4 text-[15px] text-slate-600">About <b className="num text-ink">{formatMoney(monthlyCost(bills), group.currency)}</b> a month for {on.length} {on.length === 1 ? "expense" : "expenses"}, written in the ledger by {on.length === 1 ? "itself" : "themselves"}.</p>
            <ul className="card divide-y divide-slate-100">
              {bills.map((b) => {
                const staff = b.staffShares as BillPayer[];
                return (
                  <li key={b.id} className={b.active ? "" : "bg-slate-50"}>
                    <Link href={`/groups/${id}/recurring/${b.id}`} className="flex items-center gap-3 px-4 pt-4 transition">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[22px]" aria-hidden="true">{categoryOf(b.category).icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{b.description}</span>
                        <span className="block text-[13px] text-slate-500">{describeSchedule(b.frequency, b.dayOfMonth, b.nextDate)}</span>
                        {staff.length > 0 && <span className="block text-[13px] text-slate-500">{b.staffPercent}% covered by {staff.map((s) => name(s.memberId)).join(", ")}</span>}
                      </span>
                      <span className="num font-semibold">{formatMoney(b.amount, group.currency)}</span>
                    </Link>
                    <div className="flex items-center gap-1 pb-2.5 pl-[4.25rem] pr-2 pt-1 text-sm">
                      <span className={`flex-1 font-medium ${b.active ? "text-credit-800" : "text-slate-500"}`}>{b.active ? `Next: ${fmt(b.nextDate)}` : "Paused"}</span>
                      {b.active ? (
                        <ConfirmButton action={pauseRecurringBill.bind(null, id, b.id)} message={`Pause "${b.description}"? It won't be added until you resume it.`} className="rounded-full px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100" tone="normal">Pause</ConfirmButton>
                      ) : (
                        <ConfirmButton action={resumeRecurringBill.bind(null, id, b.id)} message={`Resume "${b.description}"? Dates missed while it was paused are not added.`} className="rounded-full px-3 py-1.5 font-semibold text-credit-700 hover:bg-credit-50" tone="normal">Resume</ConfirmButton>
                      )}
                      <ConfirmButton action={stopRecurringBill.bind(null, id, b.id)} message={`Stop "${b.description}" for good? Expenses already added stay.`} className="rounded-full px-3 py-1.5 font-semibold text-debit-700 hover:bg-debit-50">Stop</ConfirmButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </OfficeShell>
  );
}
