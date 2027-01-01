"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyGroup } from "@/lib/notify";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { applyDeletePayment, applyPayment, createRequest, preparePayment } from "@/lib/group-ops";
import { formatMoney } from "@/lib/money";
import { canChangePayment, viewerOf } from "@/lib/privacy";
import { canManage, needsApproval } from "@/lib/roles";

export async function recordSettlement(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member, group } = await requireMembership(groupId);
  const field = (k: string) => String(formData.get(k) ?? "");
  const res = await preparePayment(groupId, { from: field("from"), to: field("to"), amount: field("amount"), date: field("date"), note: field("note") });
  if ("error" in res) return res;
  const p = res.prep;
  const money = formatMoney(p.amount, group.currency);
  if (!canManage(member.role) && p.from !== member.id && p.to !== member.id) return { error: "You can only record payments you made or received." };

  if (needsApproval(group, member.role)) {
    const request = await createRequest(groupId, member.id, { kind: "payment.create", payload: { input: p.input }, summary: `${p.fromName} paid ${p.toName} ${money}`, amount: p.amount });
    await logActivity(groupId, user, `asked to record that ${p.fromName} paid ${p.toName} ${money}`, { kind: "request", requestId: request.id });
    await notifyGroup(groupId, user.id, {
      kind: "request",
      managersOnly: true,
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} asks to record that ${p.fromName} paid ${p.toName} ${money}. Tap to review.`,
    });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const done = await applyPayment(groupId, group.currency, p, user.id);
  await logActivity(groupId, user, done.message, { kind: "payment", members: done.members, settlementId: done.settlementId });
  await notifyGroup(groupId, user.id, {
    kind: "payment",
    url: `/groups/${groupId}`,
    body: (r) =>
      r.memberId === p.to
        ? `${p.fromName} paid you ${money}${member.id !== p.from ? ` (recorded by ${user.name})` : ""}`
        : r.memberId === p.from
          ? `${user.name} recorded that you paid ${p.toName} ${money}`
          : viewerOf({ id: r.memberId, role: r.role, userId: r.userId, group })
            ? null
            : `${user.name} ${done.message}`,
  });
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}

export async function deleteSettlement(groupId: string, settlementId: string) {
  const { user, member, group } = await requireMembership(groupId);
  const s = await db.settlement.findFirst({ where: { id: settlementId, groupId }, include: { from: true, to: true } });
  if (!s || !canChangePayment(member, user.id, s)) redirect(`/groups/${groupId}`);

  if (needsApproval(group, member.role)) {
    const money = formatMoney(s.amount, group.currency);
    const request = await createRequest(groupId, member.id, { kind: "payment.delete", targetId: s.id, payload: {}, summary: `Delete the payment ${s.from.name} → ${s.to.name} (${money})`, amount: s.amount });
    await logActivity(groupId, user, `asked to delete the payment ${s.from.name} → ${s.to.name} (${money})`, { kind: "request", requestId: request.id });
    await notifyGroup(groupId, user.id, {
      kind: "request",
      managersOnly: true,
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} asks to delete the payment ${s.from.name} → ${s.to.name} (${money}). Tap to review.`,
    });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const done = await applyDeletePayment(groupId, group.currency, settlementId);
  if (!("error" in done)) {
    await logActivity(groupId, user, done.message, { kind: "payment", members: done.members });
    await notifyGroup(groupId, user.id, {
      kind: "payment",
      url: `/groups/${groupId}`,
      body: (r) => (viewerOf({ id: r.memberId, role: r.role, userId: r.userId, group }) && !done.members.includes(r.memberId) ? null : `${user.name} ${done.message}`),
    });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}
