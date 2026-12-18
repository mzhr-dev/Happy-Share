"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMembership, logActivity } from "@/lib/access";
import { db } from "@/lib/db";
import { formatMoney, toMinor } from "@/lib/money";
import type { FormState } from "@/lib/form-state";

export async function recordSettlement(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, group } = await requireMembership(groupId);
  const fromId = String(formData.get("from") ?? "");
  const toId = String(formData.get("to") ?? "");
  const amount = toMinor(String(formData.get("amount") ?? ""));
  const dateStr = String(formData.get("date") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 120) || null;

  if (!fromId || !toId) return { error: "Pick who paid and who received." };
  if (fromId === toId) return { error: "The payer and receiver must be different people." };
  if (amount === null || amount <= 0) return { error: "Enter a valid amount." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return { error: "Pick a date." };

  const people = await db.member.findMany({ where: { groupId, id: { in: [fromId, toId] }, active: true } });
  if (people.length !== 2) return { error: "Both people must be in the group." };
  const name = (id: string) => people.find((p) => p.id === id)!.name;

  await db.settlement.create({
    data: { groupId, fromMemberId: fromId, toMemberId: toId, amount, date: new Date(`${dateStr}T12:00:00Z`), note, createdById: user.id },
  });
  await logActivity(groupId, user, `recorded that ${name(fromId)} paid ${name(toId)} ${formatMoney(amount, group.currency)}`);
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}?tab=balances`);
}

export async function deleteSettlement(groupId: string, settlementId: string) {
  const { user, group } = await requireMembership(groupId);
  const s = await db.settlement.findFirst({ where: { id: settlementId, groupId }, include: { from: true, to: true } });
  if (s) {
    await db.settlement.delete({ where: { id: s.id } });
    await logActivity(groupId, user, `deleted the payment ${s.from.name} → ${s.to.name} (${formatMoney(s.amount, group.currency)})`);
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}?tab=payments`);
}
