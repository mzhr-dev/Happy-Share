import { ExpenseForm } from "@/components/expense-form";
import { OfficeExpenseForm } from "@/components/office/expense-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { officePeople } from "@/lib/office-data";
import { canManage, needsApproval } from "@/lib/roles";
import { FREQUENCIES, type Frequency } from "@/lib/schedule";
import { db } from "@/lib/db";

export const metadata = { title: "Add expense" };

export default async function NewExpensePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ repeat?: string }> }) {
  const { id } = await params;
  const { member, group } = await requireMembership(id);
  if (group.kind === "office") {
    const asked = (await searchParams).repeat as Frequency;
    const repeat = canManage(member.role) && FREQUENCIES.includes(asked) ? asked : "none";
    return (
      <>
        <PageHeader title={repeat === "none" ? "Add expense" : "Add repeating expense"} back={repeat === "none" ? `/groups/${id}` : `/groups/${id}/recurring`} subtitle={group.name} />
        <main className="mx-auto max-w-2xl px-4 pt-4">
          <OfficeExpenseForm groupId={id} currency={group.currency} people={await officePeople(id, member)} meId={member.id} manages={canManage(member.role)} approval={needsApproval(group, member.role)} repeat={repeat} />
        </main>
      </>
    );
  }
  const people = await db.member.findMany({ where: { groupId: id, active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Add expense" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pt-4">
        <ExpenseForm groupKind={group.kind} groupId={id} currency={group.currency} people={[...people].sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id))} meId={member.id} approval={needsApproval(group, member.role)} />
      </main>
    </>
  );
}
