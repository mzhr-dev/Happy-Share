import Link from "next/link";
import { pauseRecurringBill, resumeRecurringBill, stopRecurringBill } from "@/app/actions/recurring";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { seesBill, viewerOf } from "@/lib/privacy";
import { addDueBills, type BillPayer, type BillSplit } from "@/lib/recurring";
import { describeSchedule } from "@/lib/schedule";
import { OfficeRepeating } from "./office";

export const metadata = { title: "Repeating bills" };

export default async function RecurringPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind === "office") return <OfficeRepeating member={me} group={group} />;
  await addDueBills([id]);
  const viewer = viewerOf(me);
  const [all, members] = await Promise.all([
    db.recurringBill.findMany({ where: { groupId: id }, orderBy: [{ active: "desc" }, { nextDate: "asc" }] }),
    db.member.findMany({ where: { groupId: id }, select: { id: true, name: true } }),
  ]);
  const bills = all.filter((b) => seesBill(viewer, b));
  const nameOf = new Map(members.map((m) => [m.id, m.id === me.id ? "You" : m.name]));
  const name = (mid: string) => nameOf.get(mid) ?? "Someone";
  const cur = group.currency;
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <PageHeader title="Repeating bills" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-4">
        <p className="mb-4 text-sm text-slate-600">
          Bills like rent, WiFi or a maid are added to the group automatically on their date, with the same people and split.
        </p>
        {bills.length === 0 ? (
          <EmptyState icon="🔁" title="No repeating bills yet">
            When you add an expense, choose <strong>Repeat → Every month</strong> to make it repeat.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {bills.map((b) => {
              const payers = b.payers as BillPayer[];
              const splits = b.splits as BillSplit[];
              return (
                <li key={b.id} className={`card p-4 ${b.active ? "" : "opacity-75"}`}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{categoryOf(b.category).icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold">{b.description}</span>
                        {!b.active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Paused</span>}
                      </div>
                      <div className="text-sm text-slate-600">{describeSchedule(b.frequency, b.dayOfMonth, b.nextDate)}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        {payers.length === 1 ? `${name(payers[0].memberId)} pays` : `${payers.length} people pay`}, split between{" "}
                        {splits.map((s) => name(s.memberId)).join(", ")}
                      </div>
                      {b.active && <div className="mt-1 text-xs font-medium text-credit-800">Next: {fmt(b.nextDate)}</div>}
                    </div>
                    <span className="num font-semibold">{formatMoney(b.amount, cur)}</span>
                  </div>
                  <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3 text-sm">
                    {b.active ? (
                      <ConfirmButton
                        action={pauseRecurringBill.bind(null, id, b.id)}
                        message={`Pause "${b.description}"? It won't be added until you resume it.`}
                        className="btn-secondary px-3 py-1.5"
                        tone="normal"
                      >
                        Pause
                      </ConfirmButton>
                    ) : (
                      <ConfirmButton
                        action={resumeRecurringBill.bind(null, id, b.id)}
                        message={`Resume "${b.description}"? Dates missed while it was paused are not added.`}
                        className="btn-secondary px-3 py-1.5"
                        tone="normal"
                      >
                        Resume
                      </ConfirmButton>
                    )}
                    <ConfirmButton
                      action={stopRecurringBill.bind(null, id, b.id)}
                      message={`Stop "${b.description}" for good? Expenses already added stay.`}
                      className="rounded-lg px-3 py-1.5 font-medium text-debit-700 hover:bg-debit-50"
                    >
                      Stop
                    </ConfirmButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-6 text-center text-xs text-slate-500">
          To change the amount or people, stop the bill and{" "}
          <Link href={`/groups/${id}/expenses/new`} className="font-semibold text-credit-700">add a new repeating expense</Link>.
        </p>
      </main>
    </>
  );
}
