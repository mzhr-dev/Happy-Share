import { apiMembership, json } from "@/lib/api";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import type { ExpenseInput, PaymentInput } from "@/lib/group-ops";
import { formatMoney, toMinor } from "@/lib/money";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

const dayFmt = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? dayFmt.format(new Date(`${iso}T12:00:00Z`)) : iso);

/** Waiting and recently handled change requests (all for admins and managers, your own for members). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    const { member: me, group } = await apiMembership(id);
    const manages = canManage(me.role);
    const mine = manages ? {} : { memberId: me.id };
    const [pending, done, members] = await Promise.all([
      db.changeRequest.findMany({ where: { groupId: id, status: "pending", ...mine }, include: { member: true }, orderBy: { createdAt: "asc" } }),
      db.changeRequest.findMany({ where: { groupId: id, status: { not: "pending" }, ...mine }, include: { member: true }, orderBy: { decidedAt: "desc" }, take: 15 }),
      db.member.findMany({ where: { groupId: id }, select: { id: true, name: true } }),
    ]);
    const name = (mid: string) => (mid === me.id ? "you" : members.find((m) => m.id === mid)?.name ?? "someone");
    const m = (v: number) => formatMoney(v, group.currency);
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
    return {
      manages,
      requireApproval: group.requireApproval,
      pending: pending.map((r) => ({
        id: r.id,
        kind: r.kind,
        summary: r.summary,
        memberId: r.memberId,
        memberName: r.member.name,
        isMine: r.memberId === me.id,
        createdAt: r.createdAt.toISOString(),
        details: details(r),
      })),
      done: done.map((r) => ({
        id: r.id,
        summary: r.summary,
        status: r.status,
        isMine: r.memberId === me.id,
        memberName: r.member.name,
        decidedBy: r.decidedBy,
        decidedAt: r.decidedAt?.toISOString() ?? null,
      })),
    };
  });
}
