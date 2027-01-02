import Link from "next/link";
import { notFound } from "next/navigation";
import { StaffForm } from "@/components/office/staff-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { monthKey } from "@/lib/report";
import { canManage } from "@/lib/roles";

export const metadata = { title: "Add staff" };

export default async function NewStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office" || !canManage(me.role)) notFound();
  return (
    <>
      <PageHeader title="Add staff" back={`/groups/${id}/salary`} subtitle={group.name} />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-4 sm:px-6">
        <StaffForm groupId={id} currency={group.currency} thisMonth={monthKey(new Date())} />
        <p className="mt-5 text-center text-sm text-slate-500">
          They don&apos;t need the app. To let them see their own pay, <Link href={`/groups/${id}/settings`} className="font-semibold text-credit-700">send them the invite link</Link> afterwards.
        </p>
      </main>
    </>
  );
}
