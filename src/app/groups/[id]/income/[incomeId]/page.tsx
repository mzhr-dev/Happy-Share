import { notFound } from "next/navigation";
import { deleteIncome } from "@/app/actions/office";
import { ConfirmButton } from "@/components/confirm-button";
import { IncomeForm } from "@/components/office/income-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";
import { officePeople } from "@/lib/office-data";
import { canManage } from "@/lib/roles";

export const metadata = { title: "Income" };

export default async function IncomePage({ params }: { params: Promise<{ id: string; incomeId: string }> }) {
  const { id, incomeId } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office" || !canManage(me.role)) notFound();
  const [i, people] = await Promise.all([db.income.findFirst({ where: { id: incomeId, groupId: id }, include: { member: true } }), officePeople(id, me)]);
  if (!i) notFound();
  if (i.member && !people.some((p) => p.id === i.memberId)) people.push({ id: i.member.id, name: i.member.name, job: "", earns: false, percent: i.member.commissionPercent });
  return (
    <>
      <PageHeader title="Income" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-xl space-y-3 px-4 pb-16 pt-4 sm:px-6">
        <IncomeForm groupId={id} incomeId={i.id} currency={group.currency} people={people} meId={me.id} manages start={{ description: i.description, amount: toMajorString(i.amount), date: i.date.toISOString().slice(0, 10), memberId: i.memberId ?? "", percent: i.percent === null ? "" : String(i.percent) }} />
        <ConfirmButton action={deleteIncome.bind(null, id, i.id)} message={`Delete "${i.description}"?${i.commission ? ` ${i.member?.name}'s commission on it goes too.` : ""}`} confirmLabel="Delete income" className="btn-danger w-full">Delete income</ConfirmButton>
      </main>
    </>
  );
}
