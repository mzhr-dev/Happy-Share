import Link from "next/link";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import type { ExpenseInput, PaymentInput } from "@/lib/group-ops";
import { formatMoney, toMinor } from "@/lib/money";
import { canManage } from "@/lib/roles";
import { RequestButtons } from "./buttons";

export const metadata = { title: "Approvals" };

const KIND: Record<string, { label: string; tone: string }> = {
  "expense.create": { label: "New expense", tone: "bg-credit-100 text-credit-800" },
  "expense.update": { label: "Edit", tone: "bg-sky-100 text-sky-800" },
  "expense.delete": { label: "Delete", tone: "bg-debit-100 text-debit-800" },
  "payment.create": { label: "New payment", tone: "bg-credit-100 text-credit-800" },
  "payment.delete": { label: "Delete payment", tone: "bg-debit-100 text-debit-800" },
};
const STATUS: Record<string, string> = { approved: "Approved", rejected: "Rejected", cancelled: "Taken back" };

const when = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? dayFmt.format(new Date(`${iso}T12:00:00Z`)) : iso);

export default async function ApprovalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  const manages = canManage(me.role);
  const mine = manages ? {} : { memberId: me.id };
  const [pending, done, members] = await Promise.all([
    db.changeRequest.findMany({ where: { groupId: id, status: "pending", ...mine }, include: { member: true }, orderBy: { createdAt: "asc" } }),
    db.changeRequest.findMany({ where: { groupId: id, status: { not: "pending" }, ...mine }, include: { member: true }, orderBy: { decidedAt: "desc" }, take: 15 }),
    db.member.findMany({ where: { groupId: id }, select: { id: true, name: true } }),
  ]);
  const name = (mid: string) => (mid === me.id ? "you" : members.find((m) => m.id === mid)?.name ?? "someone");
  const m = (v: number) => formatMoney(v, group.currency);

  // What the change would be now, for edits and deletes.
  const targets = await db.expense.findMany({
    where: { groupId: id, id: { in: pending.filter((r) => r.kind.startsWith("expense.") && r.targetId).map((r) => r.targetId!) } },
    select: { id: true, amount: true, description: true },
  });

  function details(r: (typeof pending)[number]) {
    const p = r.payload as { input?: ExpenseInput | PaymentInput };
    if ((r.kind === "expense.create" || r.kind === "expense.update") && p.input) {
      const e = p.input as ExpenseInput;
      const cat = categoryOf(e.category);
      const old = targets.find((t) => t.id === r.targetId);
      const payers = e.payers.length === 1 ? name(e.payers[0].memberId) : e.payers.map((x) => `${name(x.memberId)} ${m(toMinor(x.amount || "0") ?? 0)}`).join(", ");
      return [
        `${cat.icon} ${cat.label}, ${day(e.date)}`,
        `Paid by ${payers}`,
        `Split ${e.splitType === "equal" ? "equally" : `by ${e.splitType}`} between ${e.splits.map((s) => name(s.memberId)).join(", ")}`,
        old ? `Now: "${old.description}" for ${m(old.amount)}` : r.kind === "expense.update" ? "The expense has been deleted since" : null,
      ].filter(Boolean) as string[];
    }
    if (r.kind === "payment.create" && p.input) {
      const pay = p.input as PaymentInput;
      return [`On ${day(pay.date)}${pay.note ? `: ${pay.note}` : ""}`];
    }
    if (r.kind === "expense.delete" && !targets.some((t) => t.id === r.targetId)) return ["Already deleted"];
    return [];
  }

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
                <li key={r.id} className="card pop-in p-4">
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
                  <RequestButtons groupId={id} requestId={r.id} canDecide={manages} isMine={r.memberId === me.id} />
                </li>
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
