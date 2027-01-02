import { notFound } from "next/navigation";
import { StaffForm } from "@/components/office/staff-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { payTypeOf } from "@/lib/office";
import { staffDetails } from "@/lib/office-data";
import { monthKey } from "@/lib/report";
import { canManage } from "@/lib/roles";

export const metadata = { title: "Job and pay" };

export default async function EditStaffPage({ params }: { params: Promise<{ id: string; memberId: string }> }) {
  const { id, memberId } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind !== "office" || !canManage(me.role)) notFound();
  const s = await staffDetails(id, memberId);
  if (!s) notFound();
  const pay = payTypeOf(s.pay, s.percent);
  return (
    <>
      <PageHeader title="Job and pay" back={`/groups/${id}/salary/${memberId}`} subtitle={s.name} />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-4 sm:px-6">
        {/* Never set: start on "Salary", the usual case. */}
        <StaffForm groupId={id} memberId={memberId} currency={group.currency} thisMonth={monthKey(new Date())} start={{ name: s.name, job: s.job, pay: pay === "none" && s.pay === null ? "salary" : pay, salary: s.salary, commission: s.percent === null ? "" : String(s.percent) }} />
      </main>
    </>
  );
}
