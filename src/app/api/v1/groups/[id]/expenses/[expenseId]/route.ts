import { ApiError, apiMembership, json } from "@/lib/api";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";
import { canChangeExpense, expenseWhere, isOfficeStyle, officeReceiptLines, receiptLines, viewerOf } from "@/lib/privacy";

export const dynamic = "force-dynamic";

/** One expense: the receipt, and the form's starting values for editing it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; expenseId: string }> }) {
  const { id, expenseId } = await params;
  return json(async () => {
    const { user, member, group } = await apiMembership(id);
    const expense = await db.expense.findFirst({
      where: { id: expenseId, groupId: id, ...expenseWhere(viewerOf(member)) },
      include: { payers: { include: { member: true } }, splits: { include: { member: true } }, staffShares: { include: { member: true } } },
    });
    if (!expense) throw new ApiError(404, "This expense was deleted.");
    const creator = expense.recurringBillId ? null : await db.user.findUnique({ where: { id: expense.createdById }, select: { name: true } });
    const type = expense.splitType;
    const canEdit = canChangeExpense(member.role, user.id, expense);
    const officeStyle = isOfficeStyle(group.kind, expense);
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
        splitLabel: type === "equal" ? `Split equally between ${expense.splits.length}` : "Split by amount",
        ...(officeStyle ? officeReceiptLines(expense, member) : receiptLines(expense, member)),
        footnote: expense.recurringBillId ? "Added by a repeating bill" : `Added by ${creator?.name ?? "someone"}`,
      },
      repeating: !!expense.recurringBillId,
      canEdit,
      // The edit form's starting values hold everyone's amounts: only for people who may edit.
      initial: !canEdit ? null : {
        description: expense.description,
        amount: toMajorString(expense.amount),
        category: expense.category,
        date: expense.date.toISOString().slice(0, 10),
        splitType: type === "equal" ? "equal" : "exact",
        payers: expense.payers.map((p) => ({ memberId: p.memberId, amount: toMajorString(p.amount) })),
        splits: expense.splits.map((s) => ({ memberId: s.memberId, value: type === "equal" ? "1" : toMajorString(s.amount) })),
        // People who left can still be in an old expense: their names come along.
        ...(officeStyle ? { office: { ownMoney: expense.ownMoney, percent: expense.staffPercent ?? 0, members: expense.staffShares.map((s) => s.memberId) }, staff: expense.staffShares.map((s) => ({ id: s.memberId, name: s.member.name })) } : {}),
      },
    };
  });
}
