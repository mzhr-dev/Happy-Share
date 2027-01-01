"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { createRequest } from "@/lib/group-ops";
import { formatMoney, toMinor } from "@/lib/money";
import { notifyGroup } from "@/lib/notify";
import { monthKey, monthLabel, parseMonth } from "@/lib/report";
import { canManage } from "@/lib/roles";
import { applySalary, entryLabel, mayAsk, prepareSalary, salaryRequestSummary, salaryWordsToYou } from "@/lib/salary-data";

async function office(groupId: string) {
  const m = await requireMembership(groupId);
  if (m.group.kind !== "office") notFound();
  return m;
}

/** Sets what someone earns a month, from `month` on. Earlier months keep the salary they had. */
export async function setSalary(groupId: string, memberId: string, month: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member: me, group } = await office(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can set salaries." };
  const amount = toMinor(String(formData.get("amount") ?? ""));
  if (amount === null || amount < 0) return { error: "Enter a valid amount." };
  if (amount > 2_000_000_000) return { error: "That amount is too big." };
  const from = parseMonth(month);
  if (!from || from > monthKey(new Date())) return { error: "Pick a month that has started." };
  const target = await db.member.findFirst({ where: { id: memberId, groupId, active: true } });
  if (!target) return { error: "This person isn't in the group any more." };
  await db.salaryRate.upsert({ where: { memberId_fromMonth: { memberId, fromMonth: from } }, create: { groupId, memberId, fromMonth: from, amount }, update: { amount } });
  const money = formatMoney(amount, group.currency);
  await logActivity(groupId, user, `set ${target.name}'s salary to ${money} a month from ${monthLabel(from)}`, { kind: "salary", members: [memberId] });
  if (target.userId)
    await notifyGroup(groupId, user.id, { kind: "salary", only: [target.userId], url: `/groups/${groupId}/salary/${memberId}`, body: () => `${user.name} set your salary to ${money} a month from ${monthLabel(from)}` });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

/**
 * An advance, a payment, a bonus... An admin or manager's is saved at once. Staff can only ask,
 * for themselves, for an advance or for money they spent on the office; that waits for approval.
 */
export async function addSalaryEntry(groupId: string, memberId: string, month: string, _: FormState, formData: FormData): Promise<(NonNullable<FormState> & { sent?: boolean }) | undefined> {
  const { user, member: me, group } = await office(groupId);
  const field = (k: string) => String(formData.get(k) ?? "");
  const manages = canManage(me.role);
  if (!manages && memberId !== me.id) return { error: "You can only ask for yourself." };
  const res = await prepareSalary(groupId, { memberId, month, kind: field("kind"), amount: field("amount"), date: field("date"), note: field("note") });
  if ("error" in res) return res;
  const p = res.prep;

  if (!manages) {
    if (!mayAsk(p.kind)) return { error: "Only an admin or manager can add this." };
    const summary = salaryRequestSummary(p, group.currency);
    const r = await createRequest(groupId, me.id, { kind: "salary.create", payload: { input: p.input }, summary, amount: p.amount });
    const money = formatMoney(p.amount, group.currency);
    const words = p.kind === "advance" ? `asked for an advance of ${money}` : `asked to get back ${money} spent for the office`;
    await logActivity(groupId, user, `${words}${p.note ? ` (${p.note})` : ""}`, { kind: "salary", members: [me.id], requestId: r.id });
    await notifyGroup(groupId, user.id, { kind: "request", managersOnly: true, url: `/groups/${groupId}/approvals`, body: () => `${user.name} ${words}. Tap to review.` });
    revalidatePath(`/groups/${groupId}`, "layout");
    return { sent: true };
  }

  const done = await applySalary(groupId, group.currency, p, user.id);
  await logActivity(groupId, user, done.message, { kind: "salary", members: done.members });
  if (p.userId)
    await notifyGroup(groupId, user.id, { kind: "salary", only: [p.userId], url: `/groups/${groupId}/salary/${memberId}`, body: () => salaryWordsToYou(p, group.currency, user.name) });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function deleteSalaryEntry(groupId: string, entryId: string): Promise<FormState> {
  const { user, member: me, group } = await office(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can delete this." };
  const e = await db.salaryEntry.findFirst({ where: { id: entryId, groupId }, include: { member: true } });
  if (!e) return { error: "This was already deleted." };
  await db.salaryEntry.delete({ where: { id: e.id } });
  await logActivity(groupId, user, `deleted "${entryLabel(e.kind)}" of ${formatMoney(e.amount, group.currency)} for ${e.member.name}`, { kind: "salary", members: [e.memberId] });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}
