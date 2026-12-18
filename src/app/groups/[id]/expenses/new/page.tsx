import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { loadGroupData } from "@/lib/group-data";

export const metadata = { title: "Add expense" };

export default async function NewExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member, group } = await requireMembership(id);
  const { fund } = await loadGroupData(id);
  const people = await db.member.findMany({ where: { groupId: id, active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Add expense" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pt-4">
        <ExpenseForm groupId={id} currency={group.currency} people={[...people].sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id))} meId={member.id} fundLeft={fund.left} />
      </main>
    </>
  );
}
