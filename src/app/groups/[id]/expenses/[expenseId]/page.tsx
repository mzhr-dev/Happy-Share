import { notFound } from "next/navigation";
import { deleteExpense } from "@/app/actions/expenses";
import { ConfirmButton } from "@/components/confirm-button";
import { ExpenseForm } from "@/components/expense-form";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { db } from "@/lib/db";
import { loadGroupData } from "@/lib/group-data";
import { formatMoney, toMajorString } from "@/lib/money";
import type { SplitType } from "@/lib/split";

export const metadata = { title: "Expense" };

export default async function ExpensePage({ params }: { params: Promise<{ id: string; expenseId: string }> }) {
  const { id, expenseId } = await params;
  const { member, group } = await requireMembership(id);
  const expense = await db.expense.findFirst({
    where: { id: expenseId, groupId: id },
    include: { payers: { include: { member: true } }, splits: { include: { member: true } } },
  });
  if (!expense) notFound();
  const people = await db.member.findMany({ where: { groupId: id, active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  const { fund } = await loadGroupData(id);
  const creator = await db.user.findUnique({ where: { id: expense.createdById }, select: { name: true } });
  const cur = group.currency;
  const type = expense.splitType as SplitType;

  const initial = {
    description: expense.description,
    amount: toMajorString(expense.amount),
    category: expense.category,
    date: expense.date.toISOString().slice(0, 10),
    splitType: type,
    fromFund: expense.fromFund,
    payers: expense.payers.map((p) => ({ memberId: p.memberId, amount: toMajorString(p.amount) })),
    splits: expense.splits.map((s) => ({
      memberId: s.memberId,
      value: type === "exact" ? toMajorString(s.amount) : type === "equal" ? "1" : String(s.input ?? ""),
    })),
  };

  return (
    <>
      <PageHeader title={expense.description} back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pt-4">
        <section className="card mb-5 p-5">
          <div className="flex items-start gap-3">
            <span className="text-3xl">{categoryOf(expense.category).icon}</span>
            <div className="flex-1">
              <div className="num text-2xl font-bold">{formatMoney(expense.amount, cur)}</div>
              <div className="text-sm text-stone-500">
                {expense.date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} · {categoryOf(expense.category).label}
              </div>
              <div className="mt-0.5 text-xs text-stone-400">
                {expense.recurringBillId ? "Added automatically by a repeating bill" : `Added by ${creator?.name ?? "someone"}`}
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Paid by</div>
              {expense.fromFund ? (
                <div className="flex justify-between text-[15px]">
                  <span>💰 Group fund</span><span className="num">{formatMoney(expense.amount, cur)}</span>
                </div>
              ) : (
                expense.payers.map((p) => (
                  <div key={p.id} className="flex justify-between text-[15px]">
                    <span>{p.member.name}</span><span className="num">{formatMoney(p.amount, cur)}</span>
                  </div>
                ))
              )}
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Each person&apos;s share</div>
              {expense.splits.map((s) => (
                <div key={s.id} className="flex justify-between text-[15px]">
                  <span>{s.member.name}</span><span className="num">{formatMoney(s.amount, cur)}</span>
                </div>
              ))}
            </div>
          </div>
          {expense.recurringBillId && (
            <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              🔁 This repeats. Changes here only affect this one.{" "}
              <a href={`/groups/${id}/recurring`} className="font-semibold underline">Manage repeating bills</a>
            </p>
          )}
        </section>

        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Edit</h2>
        <ExpenseForm groupId={id} currency={cur} people={[...people].sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id))} meId={member.id} expenseId={expense.id} initial={initial} fundLeft={fund.left} />
        <div className="pb-10">
          <ConfirmButton
            action={deleteExpense.bind(null, id, expense.id)}
            message={`Delete "${expense.description}"? This changes everyone's balances.`}
            className="btn-danger w-full"
          >
            Delete expense
          </ConfirmButton>
        </div>
      </main>
    </>
  );
}
