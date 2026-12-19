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
  type PaymentInput,
} from "@/lib/group-ops";
import { canManage } from "@/lib/roles";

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
  let result: { error: string } | { message: string };
  try {
    if (r.kind === "expense.create" || r.kind === "expense.update") {
      const prep = await prepareExpense(groupId, group.currency, payload.input);
      result = "error" in prep ? prep : await applyExpense(groupId, group.currency, r.kind === "expense.update" ? r.targetId : null, prep.prep, createdBy);
    } else if (r.kind === "expense.delete") {
      result = await applyDeleteExpense(groupId, group.currency, r.targetId ?? "");
    } else if (r.kind === "payment.create") {
      const prep = await preparePayment(groupId, payload.input as PaymentInput);
      result = "error" in prep ? prep : await applyPayment(groupId, group.currency, prep.prep, createdBy);
    } else if (r.kind === "payment.delete") {
      result = await applyDeletePayment(groupId, group.currency, r.targetId ?? "");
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
  await logActivity(groupId, user, `approved ${r.member.name}'s request and ${result.message}`);
  const done = result.message;
  await notifyGroup(groupId, user.id, {
    kind: "decision",
    url: `/groups/${groupId}`,
    body: (p) => (p.memberId === r.memberId ? `${user.name} approved your request: ${r.summary}` : `${user.name} approved ${r.member.name}'s request and ${done}`),
  });
  revalidatePath(`/groups/${groupId}`, "layout");
}

export async function rejectRequest(groupId: string, requestId: string): Promise<Result> {
  const { user, member: me } = await requireMembership(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can reject changes." };
  const r = await pending(groupId, requestId);
  if (!r) return { error: "This request was already handled." };
  await db.changeRequest.update({ where: { id: r.id }, data: { status: "rejected", decidedBy: user.name, decidedAt: new Date() } });
  await logActivity(groupId, user, `rejected ${r.member.name}'s request: ${r.summary}`);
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
  await logActivity(groupId, user, `took back their request: ${r.summary}`);
  revalidatePath(`/groups/${groupId}`, "layout");
}
