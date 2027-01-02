import Link from "next/link";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { requestDetails } from "@/lib/requests";
import { canManage } from "@/lib/roles";
import { RequestCard } from "./buttons";

export const metadata = { title: "Approvals" };

const KIND: Record<string, { label: string; tone: string }> = {
  "expense.create": { label: "New expense", tone: "bg-credit-100 text-credit-800" },
  "expense.update": { label: "Edit", tone: "bg-sky-100 text-sky-800" },
  "expense.delete": { label: "Delete", tone: "bg-debit-100 text-debit-800" },
  "payment.create": { label: "New payment", tone: "bg-credit-100 text-credit-800" },
  "salary.create": { label: "Pay", tone: "bg-amber-100 text-amber-900" },
  "income.create": { label: "Income", tone: "bg-credit-100 text-credit-800" },
  "payment.delete": { label: "Delete payment", tone: "bg-debit-100 text-debit-800" },
};
const STATUS: Record<string, string> = { approved: "Approved", rejected: "Rejected", cancelled: "Taken back" };

const when = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default async function ApprovalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  const manages = canManage(me.role);
  const mine = manages ? {} : { memberId: me.id };
  const [pending, done] = await Promise.all([
    db.changeRequest.findMany({ where: { groupId: id, status: "pending", ...mine }, include: { member: true }, orderBy: { createdAt: "asc" } }),
    db.changeRequest.findMany({ where: { groupId: id, status: { not: "pending" }, ...mine }, include: { member: true }, orderBy: { decidedAt: "desc" }, take: 15 }),
  ]);
  const details = await requestDetails(id, group.currency, me.id, pending);

  return (
    <>
      <PageHeader title={manages ? "Approvals" : "My requests"} back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl space-y-7 px-4 py-5 pb-16 sm:px-6">
        {!group.requireApproval && manages && pending.length === 0 && (
          <p className="card p-4 text-sm text-slate-600">
            Approvals are off, so members&apos; changes are added straight away.{" "}
            <Link href={`/groups/${id}/settings`} className="font-semibold text-credit-800 underline underline-offset-4">Turn them on in Group settings</Link>
          </p>
        )}

        <section>
          <h2 className="mb-1 section-title">Waiting ({pending.length})</h2>
          <p className="mb-3 text-sm text-slate-500">
            {manages ? "Nothing changes in the group until you approve it." : "An admin or manager will approve or reject these. You can take one back while it waits."}
          </p>
          {pending.length === 0 ? (
            <EmptyState icon="✅" title="All caught up">{manages ? "No changes are waiting for approval." : "You have no requests waiting."}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {pending.map((r) => (
                <RequestCard key={r.id} groupId={id} requestId={r.id} canDecide={manages} isMine={r.memberId === me.id}>
                  <div className="flex items-start gap-3">
                    <Avatar name={r.member.name} id={r.member.id} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold">{r.memberId === me.id ? "You" : r.member.name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${KIND[r.kind]?.tone ?? ""}`}>{KIND[r.kind]?.label ?? r.kind}</span>
                        <span className="text-xs text-slate-500">{when.format(r.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-[15px] font-medium text-ink">{r.summary}</p>
                      {details(r).map((d, i) => (
                        <p key={i} className="text-[13px] text-slate-500">{d}</p>
                      ))}
                    </div>
                  </div>
                </RequestCard>
              ))}
            </ul>
          )}
        </section>

        {done.length > 0 && (
          <section>
            <h2 className="mb-2 section-title">Recently handled</h2>
            <ul className="card divide-y divide-slate-100">
              {done.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px]">{r.summary}</div>
                    <div className="truncate text-[13px] text-slate-500">
                      {r.memberId === me.id ? "Your request" : `${r.member.name}'s request`}
                      {r.decidedBy ? `, by ${r.decidedBy}` : ""}
                      {r.decidedAt ? `, ${when.format(r.decidedAt)}` : ""}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      r.status === "approved" ? "bg-credit-100 text-credit-800" : r.status === "rejected" ? "bg-debit-100 text-debit-800" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {STATUS[r.status] ?? r.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
