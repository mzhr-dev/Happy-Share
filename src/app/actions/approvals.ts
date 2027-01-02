"use server";

import { revalidatePath } from "next/cache";
import { notifyGroup } from "@/lib/notify";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import {
  applyDeleteExpense,
  applyDeletePayment,
  applyExpense,
  applyPayment,
  prepareExpense,
  preparePayment,
  type Done,
  type PaymentInput,
} from "@/lib/group-ops";
import { watchBudget } from "@/lib/budget-data";
import { viewerOf } from "@/lib/privacy";
import { canManage } from "@/lib/roles";
import { applyIncome, prepareIncome, type IncomeInput } from "@/lib/office-data";
import { applySalary, prepareSalary, type SalaryInput } from "@/lib/salary-data";

type Result = { error?: string } | undefined;

async function pending(groupId: string, requestId: string) {
  return db.changeRequest.findFirst({ where: { id: requestId, groupId, status: "pending" }, include: { member: true } });
}

/** Applies a member's change, checking it again first (people may have left, the expense may be gone). */
export async function approveRequest(groupId: string, requestId: string): Promise<Result> {
  const { user, member: me, group } = await requireMembership(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can approve changes." };
  const r = await pending(groupId, requestId);
  if (!r) return { error: "This request was already handled." };

  // Claim it first, so two managers tapping Approve at once can't apply it twice.
  const claimed = await db.changeRequest.updateMany({
    where: { id: r.id, status: "pending" },
    data: { status: "approved", decidedBy: user.name, decidedAt: new Date() },
  });
  if (claimed.count === 0) return { error: "This request was already handled." };
  const undo = () => db.changeRequest.update({ where: { id: r.id }, data: { status: "pending", decidedBy: null, decidedAt: null } });

  const payload = r.payload as { input?: unknown };
  const createdBy = r.member.userId ?? user.id;
  let result: { error: string } | Done;
  let checkBudget = async () => {};
  try {
    if (r.kind === "expense.create" || r.kind === "expense.update") {
      const prep = await prepareExpense(groupId, group.currency, payload.input, { kind: group.kind, expenseId: r.targetId });
      if ("prep" in prep) checkBudget = await watchBudget(group, prep.prep.date);
      result = "error" in prep ? prep : await applyExpense(groupId, group.currency, r.kind === "expense.update" ? r.targetId : null, prep.prep, createdBy);
    } else if (r.kind === "expense.delete") {
      result = await applyDeleteExpense(groupId, group.currency, r.targetId ?? "");
    } else if (r.kind === "payment.create") {
      const prep = await preparePayment(groupId, payload.input as PaymentInput);
      result = "error" in prep ? prep : await applyPayment(groupId, group.currency, prep.prep, createdBy);
    } else if (r.kind === "payment.delete") {
      result = await applyDeletePayment(groupId, group.currency, r.targetId ?? "");
    } else if (r.kind === "salary.create") {
      const prep = await prepareSalary(groupId, payload.input as SalaryInput);
      result = "error" in prep ? prep : await applySalary(groupId, group.currency, prep.prep, user.id);
    } else if (r.kind === "income.create") {
      const prep = await prepareIncome(groupId, payload.input as IncomeInput);
      result = "error" in prep ? prep : await applyIncome(groupId, group.currency, null, prep.prep, createdBy);
    } else {
      result = { error: "Unknown request." };
    }
  } catch (e) {
    await undo();
    throw e;
  }
  if ("error" in result) {
    await undo();
    return { error: `Can't apply this any more: ${result.error} You can reject it instead.` };
  }
  const done = result;
  const kind = r.kind.split(".")[0] as "expense" | "payment" | "salary" | "income";
  const pay = kind === "salary" || kind === "income"; // stays between the person and the managers
  await logActivity(groupId, user, `approved ${r.member.name}'s request and ${done.message}`, {
    kind,
    members: [r.memberId, ...done.members],
    expenseId: done.expenseId,
    settlementId: done.settlementId,
  });
  await checkBudget();
  await notifyGroup(groupId, user.id, {
    kind: "decision",
    url: pay ? `/groups/${groupId}/salary/${r.memberId}` : `/groups/${groupId}`,
    body: (p) => {
      if (p.memberId === r.memberId) return `${user.name} approved your request: ${r.summary}`;
      // Members only hear about it if it involves them. Salaries stay between the person and the managers.
      const hidden = pay ? !canManage(p.role) : !!viewerOf({ id: p.memberId, role: p.role, userId: p.userId, group });
      return hidden && !done.members.includes(p.memberId) ? null : `${user.name} approved ${r.member.name}'s request and ${done.message}`;
    },
  });
  revalidatePath(`/groups/${groupId}`, "layout");
}

export async function rejectRequest(groupId: string, requestId: string): Promise<Result> {
  const { user, member: me } = await requireMembership(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can reject changes." };
  const r = await pending(groupId, requestId);
  if (!r) return { error: "This request was already handled." };
  await db.changeRequest.update({ where: { id: r.id }, data: { status: "rejected", decidedBy: user.name, decidedAt: new Date() } });
  await logActivity(groupId, user, `rejected ${r.member.name}'s request: ${r.summary}`, { kind: "request", members: [r.memberId] });
  if (r.member.userId)
    await notifyGroup(groupId, user.id, {
      kind: "decision",
      only: [r.member.userId],
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} didn't approve your request: ${r.summary}`,
    });
  revalidatePath(`/groups/${groupId}`, "layout");
}

/** The person who asked can take their request back while it's still waiting. */
export async function cancelRequest(groupId: string, requestId: string): Promise<Result> {
  const { user, member: me } = await requireMembership(groupId);
  const r = await pending(groupId, requestId);
  if (!r || r.memberId !== me.id) return { error: "This request was already handled." };
  await db.changeRequest.update({ where: { id: r.id }, data: { status: "cancelled", decidedAt: new Date() } });
  await logActivity(groupId, user, `took back a request: ${r.summary}`, { kind: "request" });
  revalidatePath(`/groups/${groupId}`, "layout");
}
