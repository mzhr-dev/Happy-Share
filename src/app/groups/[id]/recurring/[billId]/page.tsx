import { notFound } from "next/navigation";
import { OfficeExpenseForm } from "@/components/office/expense-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";
import { officePeople } from "@/lib/office-data";
import type { BillPayer } from "@/lib/recurring";
import { canManage } from "@/lib/roles";
import { firstDueFrom, type Frequency } from "@/lib/schedule";

export const metadata = { title: "Repeating expense" };

export default async function BillPage({ params }: { params: Promise<{ id: string; billId: string }> }) {
  const { id, billId } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office" || !canManage(me.role)) notFound();
  const [b, people] = await Promise.all([db.recurringBill.findFirst({ where: { id: billId, groupId: id } }), officePeople(id, me)]);
  if (!b) notFound();
  const next = firstDueFrom(b.nextDate, b.frequency as Frequency, b.dayOfMonth);
  return (
    <>
      <PageHeader title="Repeating expense" back={`/groups/${id}/recurring`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pt-4">
        <p className="mb-4 text-sm text-slate-600">Changes count from the next time it&apos;s added. What&apos;s already in the ledger stays.</p>
        <OfficeExpenseForm
          groupId={id}
          currency={group.currency}
          people={people}
          meId={me.id}
          manages
          approval={false}
          billId={b.id}
          start={{ description: b.description, amount: toMajorString(b.amount), category: b.category, date: next.toISOString().slice(0, 10), payerId: (b.payers as BillPayer[])[0]?.memberId ?? me.id, ownMoney: b.ownMoney, percent: b.staffPercent ?? 0, members: (b.staffShares as BillPayer[]).map((s) => s.memberId).filter((m) => people.some((p) => p.id === m)), repeat: b.frequency as Frequency }}
        />
      </main>
    </>
  );
}
