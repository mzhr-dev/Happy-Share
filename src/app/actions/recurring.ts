"use server";

import { revalidatePath } from "next/cache";
import { requireMembership, logActivity } from "@/lib/access";
import { billPeople, seesBill, viewerOf } from "@/lib/privacy";
import { needsApproval } from "@/lib/roles";
import { db } from "@/lib/db";
import type { BillPayer, BillSplit } from "@/lib/recurring";
import { firstDueFrom, type Frequency } from "@/lib/schedule";

type Result = { error?: string } | undefined;

export async function pauseRecurringBill(groupId: string, billId: string): Promise<Result> {
  const { user, member, group } = await requireMembership(groupId);
  if (needsApproval(group, member.role)) return { error: "In this group, only an admin or manager can change repeating bills." };
  const bill = await db.recurringBill.findFirst({ where: { id: billId, groupId } });
  if (!bill || !seesBill(viewerOf(member), bill)) return { error: "This repeating bill no longer exists." };
  await db.recurringBill.update({ where: { id: billId }, data: { active: false } });
  await logActivity(groupId, user, `paused the repeating bill "${bill.description}"`, { kind: "bill", members: billPeople(bill) });
  revalidatePath(`/groups/${groupId}`, "layout");
}

export async function resumeRecurringBill(groupId: string, billId: string): Promise<Result> {
  const { user, member, group } = await requireMembership(groupId);
  if (needsApproval(group, member.role)) return { error: "In this group, only an admin or manager can change repeating bills." };
  const bill = await db.recurringBill.findFirst({ where: { id: billId, groupId } });
  if (!bill || !seesBill(viewerOf(member), bill)) return { error: "This repeating bill no longer exists." };
  const ids = [...new Set([...(bill.payers as BillPayer[]), ...(bill.splits as BillSplit[])].map((x) => x.memberId))];
  const active = await db.member.count({ where: { id: { in: ids }, groupId, active: true } });
  if (active !== ids.length)
    return { error: "Someone in this bill has left the group. Stop this bill and add a new repeating expense instead." };
  // Carry on from today; dates missed while paused are not added.
  const nextDate = firstDueFrom(bill.nextDate, bill.frequency as Frequency, bill.dayOfMonth);
  await db.recurringBill.update({ where: { id: billId }, data: { active: true, nextDate } });
  await logActivity(groupId, user, `resumed the repeating bill "${bill.description}"`, { kind: "bill", members: billPeople(bill) });
  revalidatePath(`/groups/${groupId}`, "layout");
}

/** Stops future copies. Expenses already added stay. */
export async function stopRecurringBill(groupId: string, billId: string): Promise<Result> {
  const { user, member, group } = await requireMembership(groupId);
  if (needsApproval(group, member.role)) return { error: "In this group, only an admin or manager can change repeating bills." };
  const bill = await db.recurringBill.findFirst({ where: { id: billId, groupId } });
  if (!bill || !seesBill(viewerOf(member), bill)) return;
  await db.recurringBill.delete({ where: { id: billId } });
  await logActivity(groupId, user, `stopped the repeating bill "${bill.description}"`, { kind: "bill", members: billPeople(bill) });
  revalidatePath(`/groups/${groupId}`, "layout");
}
