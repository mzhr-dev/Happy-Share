import { ApiError, apiMembership, json } from "@/lib/api";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";

export const dynamic = "force-dynamic";

/** One expense: the receipt, and the form's starting values for editing it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; expenseId: string }> }) {
  const { id, expenseId } = await params;
  return json(async () => {
    const { member, group } = await apiMembership(id);
    const expense = await db.expense.findFirst({
      where: { id: expenseId, groupId: id },
      include: { payers: { include: { member: true } }, splits: { include: { member: true } } },
    });
    if (!expense) throw new ApiError(404, "This expense was deleted.");
    const creator = expense.recurringBillId ? null : await db.user.findUnique({ where: { id: expense.createdById }, select: { name: true } });
    const type = expense.splitType;
    const you = (mid: string, name: string) => (mid === member.id ? `${name} (you)` : name);
    return {
      receipt: {
        groupName: group.name,
        number: expense.id.slice(-6).toUpperCase(),
        icon: categoryOf(expense.category).icon,
        description: expense.description,
        category: categoryOf(expense.category).label,
        date: expense.date.toISOString(),
        amount: expense.amount,
        currency: group.currency,
        payers: expense.payers.map((p) => ({ name: you(p.memberId, p.member.name), amount: p.amount })),
        shares: [...expense.splits].sort((a, b) => b.amount - a.amount).map((s) => ({ name: you(s.memberId, s.member.name), amount: s.amount, isMe: s.memberId === member.id })),
        splitLabel: type === "equal" ? `Split equally between ${expense.splits.length}` : "Split by amount",
        footnote: expense.recurringBillId ? "Added by a repeating bill" : `Added by ${creator?.name ?? "someone"}`,
      },
      repeating: !!expense.recurringBillId,
      initial: {
        description: expense.description,
        amount: toMajorString(expense.amount),
        category: expense.category,
        date: expense.date.toISOString().slice(0, 10),
        splitType: type === "equal" ? "equal" : "exact",
        payers: expense.payers.map((p) => ({ memberId: p.memberId, amount: toMajorString(p.amount) })),
        splits: expense.splits.map((s) => ({ memberId: s.memberId, value: type === "equal" ? "1" : toMajorString(s.amount) })),
      },
    };
  });
}
