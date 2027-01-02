import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteExpense } from "@/app/actions/expenses";
import { ConfirmButton } from "@/components/confirm-button";
import { ExpenseForm } from "@/components/expense-form";
import { OfficeExpenseForm } from "@/components/office/expense-form";
import { officePeople } from "@/lib/office-data";
import { Receipt, receiptText, type ReceiptData } from "@/components/receipt";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { canChangeExpense, expenseWhere, isOfficeStyle, officeReceiptLines, receiptLines, viewerOf } from "@/lib/privacy";
import { canManage, needsApproval } from "@/lib/roles";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import { toMajorString } from "@/lib/money";
import type { SplitType } from "@/lib/split";
import { ReceiptActions } from "./receipt-actions";

export const metadata = { title: "Receipt" };

export default async function ExpensePage({ params }: { params: Promise<{ id: string; expenseId: string }> }) {
  const { id, expenseId } = await params;
  const { user, member, group } = await requireMembership(id);
  const [expense, people] = await Promise.all([
    db.expense.findFirst({
      where: { id: expenseId, groupId: id, ...expenseWhere(viewerOf(member)) },
      include: { payers: { include: { member: true } }, splits: { include: { member: true } }, staffShares: { include: { member: true } } },
    }),
    db.member.findMany({ where: { groupId: id, active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (!expense) notFound();
  const creator = expense.recurringBillId ? null : await db.user.findUnique({ where: { id: expense.createdById }, select: { name: true } });
  const cur = group.currency;
  const type = expense.splitType as SplitType;
  const canEdit = canChangeExpense(member.role, user.id, expense);

  const office = isOfficeStyle(group.kind, expense);
  const staff = office && canEdit ? await officePeople(id, member) : [];
  // People who left can still be in an old expense.
  for (const s of expense.staffShares) if (office && canEdit && !staff.some((p) => p.id === s.memberId)) staff.push({ id: s.memberId, name: s.member.name, job: "", earns: false, percent: null });

  const receipt: ReceiptData = {
    groupName: group.name,
    number: expense.id.slice(-6).toUpperCase(),
    icon: categoryOf(expense.category).icon,
    description: expense.description,
    category: categoryOf(expense.category).label,
    date: expense.date,
    amount: expense.amount,
    currency: cur,
    splitLabel: type === "equal" ? `Split equally between ${expense.splits.length}` : "Split by amount",
    ...(office ? officeReceiptLines(expense, member) : receiptLines(expense, member)),
    footnote: expense.recurringBillId ? "Added by a repeating bill" : `Added by ${creator?.name ?? "someone"}`,
  };

  const initial = {
    description: expense.description,
    amount: toMajorString(expense.amount),
    category: expense.category,
    date: expense.date.toISOString().slice(0, 10),
    // The form offers "Equally" or "Custom amounts"; older percent/shares splits open as their amounts.
    splitType: type === "equal" ? ("equal" as const) : ("exact" as const),
    payers: expense.payers.map((p) => ({ memberId: p.memberId, amount: toMajorString(p.amount) })),
    splits: expense.splits.map((s) => ({ memberId: s.memberId, value: type === "equal" ? "1" : toMajorString(s.amount) })),
  };

  return (
    <>
      <PageHeader title="Receipt" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-md px-4 pb-10 pt-6 sm:pt-10">
        <Receipt r={receipt} />
        {expense.recurringBillId && (
          <p className="mb-5 rounded-2xl bg-credit-50 px-4 py-3 text-sm text-credit-900">
            🔁 This repeats. Changes here only affect this one.{" "}
            <Link href={`/groups/${id}/recurring`} className="font-semibold underline underline-offset-2">Manage repeating bills</Link>
          </p>
        )}
        <ReceiptActions
          text={receiptText(receipt)}
          fileName={`${receipt.description.replace(/[^\p{L}\p{N} ]+/gu, "").trim() || "Receipt"} receipt.png`}
          card={<Receipt r={receipt} print={false} />}
          quoteHref={`/groups/${id}/chat?quote=expense:${expenseId}`}
          editForm={!canEdit ? null : office ?
            <OfficeExpenseForm
              groupId={id}
              currency={cur}
              people={staff}
              meId={member.id}
              manages={canManage(member.role)}
              approval={needsApproval(group, member.role)}
              expenseId={expense.id}
              start={{ ...initial, payerId: expense.payers[0]!.memberId, ownMoney: expense.ownMoney, percent: expense.staffPercent ?? 0, members: expense.staffShares.map((s) => s.memberId) }}
            /> :
            <ExpenseForm
              groupKind={group.kind}
              groupId={id}
              currency={cur}
              people={[...people].sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id))}
              meId={member.id}
              expenseId={expense.id}
              initial={initial}
              approval={needsApproval(group, member.role)}
            />
          }
          deleteButton={!canEdit ? null :
            <ConfirmButton action={deleteExpense.bind(null, id, expense.id)} message={needsApproval(group, member.role) ? `Ask to delete "${expense.description}"? An admin or manager will approve it.` : `Delete "${expense.description}"? ${office ? (expense.staffShares.length || expense.ownMoney ? "Staff pay is worked out again." : "It comes out of the ledger.") : "This changes everyone's balances."}`} confirmLabel={needsApproval(group, member.role) ? "Send request" : "Delete expense"} className="btn-danger w-full">
              {needsApproval(group, member.role) ? "Ask to delete" : "Delete expense"}
            </ConfirmButton>
          }
        />
      </main>
    </>
  );
}
