"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyGroup } from "@/lib/notify";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { applyDeleteExpense, applyExpense, createRequest, prepareExpense, type ExpenseInput } from "@/lib/group-ops";
import { formatMoney } from "@/lib/money";
import { everyWords } from "@/lib/schedule";
import { watchBudget } from "@/lib/budget-data";
import { canChangeExpense, viewerOf } from "@/lib/privacy";
import { canManage, needsApproval } from "@/lib/roles";

export type { ExpenseInput } from "@/lib/group-ops";

/**
 * An office expense as this person may enter it. The office paying is written down under whoever
 * adds it. Staff can't decide what colleagues cover, and only for themselves say "my own money".
 * Older versions of the app don't send the office part: then what was there stays.
 */
async function officeInput(input: ExpenseInput, expenseId: string | null, me: { id: string; role: string }): Promise<ExpenseInput> {
  const old = expenseId ? await db.expense.findUnique({ where: { id: expenseId }, include: { payers: true, staffShares: true } }) : null;
  const kept = { percent: old?.staffPercent ?? 0, members: old?.staffShares.map((s) => s.memberId) ?? [] };
  let office = input.office ?? (old && (old.ownMoney || old.staffPercent) ? { ownMoney: old.ownMoney, ...kept } : undefined);
  if (!office) return { ...input, office: undefined };
  let payer = office.ownMoney ? input.payers?.[0]?.memberId ?? me.id : me.id;
  if (!canManage(me.role)) {
    office = { ...office, ...kept };
    if (office.ownMoney && !(old?.ownMoney && old.payers.some((p) => p.memberId === payer))) payer = me.id;
  }
  return { ...input, office, payers: [{ memberId: payer, amount: input.amount }], splits: [] };
}

export async function saveExpense(groupId: string, expenseId: string | null, input: ExpenseInput): Promise<{ error: string } | undefined> {
  const { user, member, group } = await requireMembership(groupId);
  // Members change only what they added themselves; anything else "doesn't exist" for them.
  if (expenseId) {
    const old = await db.expense.findFirst({ where: { id: expenseId, groupId }, select: { createdById: true } });
    if (!old) return { error: "This expense no longer exists." };
    if (!canChangeExpense(member.role, user.id, old)) return { error: "Only the person who added this, or an admin or manager, can change it." };
  }
  const res = await prepareExpense(groupId, group.currency, group.kind === "office" ? await officeInput(input, expenseId, member) : input, { kind: group.kind, expenseId });
  if ("error" in res) return res;
  const p = res.prep;

  if (needsApproval(group, member.role)) {
    const money = formatMoney(p.total, group.currency);
    const request = await createRequest(groupId, member.id, {
      kind: expenseId ? "expense.update" : "expense.create",
      targetId: expenseId,
      payload: { input: p.input },
      summary: expenseId ? `Change "${p.description}" to ${money}` : `Add "${p.description}" for ${money}${p.repeat !== "none" ? `, ${everyWords(p.repeat)}` : ""}`,
      amount: p.total,
    });
    await logActivity(groupId, user, `asked to ${expenseId ? "change" : "add"} "${p.description}" (${money})`, { kind: "request", requestId: request.id });
    await notifyGroup(groupId, user.id, {
      kind: "request",
      managersOnly: true,
      url: `/groups/${groupId}/approvals`,
      body: () => `${user.name} asks to ${expenseId ? "change" : "add"} "${p.description}" (${money}). Tap to review.`,
    });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const checkBudget = await watchBudget(group, p.date);
  const done = await applyExpense(groupId, group.currency, expenseId, p, user.id);
  if ("error" in done) return done;
  await logActivity(groupId, user, done.message, { kind: "expense", members: done.members, expenseId: done.expenseId });
  await checkBudget();
  const money = (n: number) => formatMoney(n, group.currency);
  await notifyGroup(groupId, user.id, {
    kind: "expense",
    url: `/groups/${groupId}`,
    body: (r) => {
      // Members only hear about expenses they're part of.
      if (viewerOf({ id: r.memberId, role: r.role, userId: r.userId, group }) && !done.members.includes(r.memberId)) return null;
      if (expenseId) return `${user.name} ${done.message}`;
      const covers = p.staff.find((s) => s.memberId === r.memberId)?.amount ?? 0;
      if (group.kind === "office" && p.input.office) return `${user.name} added "${p.description}" (${money(p.total)})${covers ? `. You cover ${money(covers)}, off your pay` : ""}`;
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
  if (!expense || !canChangeExpense(member.role, user.id, expense)) redirect(`/groups/${groupId}`);

  if (needsApproval(group, member.role)) {
    const money = formatMoney(expense.amount, group.currency);
    const request = await createRequest(groupId, member.id, { kind: "expense.delete", targetId: expenseId, payload: {}, summary: `Delete "${expense.description}" (${money})`, amount: expense.amount });
    await logActivity(groupId, user, `asked to delete "${expense.description}" (${money})`, { kind: "request", requestId: request.id });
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
    await logActivity(groupId, user, done.message, { kind: "expense", members: done.members });
    await notifyGroup(groupId, user.id, {
      kind: "expense",
      url: `/groups/${groupId}`,
      body: (r) => (viewerOf({ id: r.memberId, role: r.role, userId: r.userId, group }) && !done.members.includes(r.memberId) ? null : `${user.name} ${done.message}`),
    });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}
