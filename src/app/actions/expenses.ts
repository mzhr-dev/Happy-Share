"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyGroup } from "@/lib/notify";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { applyDeleteExpense, applyExpense, createRequest, prepareExpense, type ExpenseInput } from "@/lib/group-ops";
import { formatMoney } from "@/lib/money";
import { needsApproval } from "@/lib/roles";

export type { ExpenseInput } from "@/lib/group-ops";

export async function saveExpense(groupId: string, expenseId: string | null, input: ExpenseInput): Promise<{ error: string } | undefined> {
  const { user, member, group } = await requireMembership(groupId);
  const res = await prepareExpense(groupId, group.currency, input);
  if ("error" in res) return res;
  const p = res.prep;

  if (needsApproval(group, member.role)) {
    if (expenseId && !(await db.expense.findFirst({ where: { id: expenseId, groupId }, select: { id: true } })))
      return { error: "This expense no longer exists." };
    const money = formatMoney(p.total, group.currency);
    await createRequest(groupId, member.id, {
      kind: expenseId ? "expense.update" : "expense.create",
      targetId: expenseId,
      payload: { input: p.input },
      summary: expenseId ? `Change "${p.description}" to ${money}` : `Add "${p.description}" for ${money}${p.repeat !== "none" ? `, every ${p.repeat === "weekly" ? "week" : "month"}` : ""}`,
      amount: p.total,
    });
    await logActivity(groupId, user, `asked to ${expenseId ? "change" : "add"} "${p.description}" (${money}), waiting for approval`);
    await notifyGroup(groupId, user.id, {
      kind: "request",
      managersOnly: true,
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} asks to ${expenseId ? "change" : "add"} "${p.description}" (${money}). Tap to review.`,
    });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const done = await applyExpense(groupId, group.currency, expenseId, p, user.id);
  if ("error" in done) return done;
  await logActivity(groupId, user, done.message);
  const money = (n: number) => formatMoney(n, group.currency);
  await notifyGroup(groupId, user.id, {
    kind: "expense",
    url: `/groups/${groupId}`,
    body: (r) => {
      if (expenseId) return `${user.name} ${done.message}`;
      const share = p.splits.find((s) => s.memberId === r.memberId)?.amount ?? 0;
      return `${user.name} added "${p.description}" (${money(p.total)})${share ? `. Your share: ${money(share)}` : ""}`;
    },
  });
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}

export async function deleteExpense(groupId: string, expenseId: string) {
  const { user, member, group } = await requireMembership(groupId);
  const expense = await db.expense.findFirst({ where: { id: expenseId, groupId } });
  if (!expense) redirect(`/groups/${groupId}`);

  if (needsApproval(group, member.role)) {
    const money = formatMoney(expense.amount, group.currency);
    await createRequest(groupId, member.id, { kind: "expense.delete", targetId: expenseId, payload: {}, summary: `Delete "${expense.description}" (${money})`, amount: expense.amount });
    await logActivity(groupId, user, `asked to delete "${expense.description}" (${money}), waiting for approval`);
    await notifyGroup(groupId, user.id, {
      kind: "request",
      managersOnly: true,
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} asks to delete "${expense.description}" (${money}). Tap to review.`,
    });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const done = await applyDeleteExpense(groupId, group.currency, expenseId);
  if (!("error" in done)) {
    await logActivity(groupId, user, done.message);
    await notifyGroup(groupId, user.id, { kind: "expense", url: `/groups/${groupId}`, body: () => `${user.name} ${done.message}` });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}
