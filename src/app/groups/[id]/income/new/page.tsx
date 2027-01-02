import { notFound, redirect } from "next/navigation";
import { IncomeForm } from "@/components/office/income-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { officePeople } from "@/lib/office-data";
import { canManage } from "@/lib/roles";

export const metadata = { title: "Add income" };

export default async function NewIncomePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office") notFound();
  if (!canManage(me.role) && me.commissionPercent === null) redirect(`/groups/${id}`);
  return (
    <>
      <PageHeader title="Add income" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-4 sm:px-6">
        <IncomeForm groupId={id} currency={group.currency} people={await officePeople(id, me)} meId={me.id} manages={canManage(me.role)} />
      </main>
    </>
  );
}
