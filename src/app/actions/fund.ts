"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMembership, logActivity } from "@/lib/access";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { loadGroupData } from "@/lib/group-data";
import { formatMoney, toMinor } from "@/lib/money";

const schema = z.object({
  memberId: z.string().min(1, "Who is it?"),
  direction: z.enum(["in", "out"]),
  amount: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  note: z.string().trim().max(120, "Note is too long.").optional(),
});

/** Someone puts money into the fund ("in"), or takes money back out of it ("out"). */
export async function addFundEntry(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, group } = await requireMembership(groupId);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { memberId, direction, note } = parsed.data;
  const amount = toMinor(parsed.data.amount);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount, like 2000." };
  const date = new Date(`${parsed.data.date}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return { error: "Pick a valid date." };
  const member = await db.member.findFirst({ where: { id: memberId, groupId, active: true } });
  if (!member) return { error: "That person is not in the group." };

  if (direction === "out") {
    const { fund } = await loadGroupData(groupId);
    if (amount > fund.left) return { error: `The fund only has ${formatMoney(Math.max(fund.left, 0), group.currency)} left.` };
  }

  await db.fundEntry.create({
    data: { groupId, memberId, amount: direction === "in" ? amount : -amount, note: note || null, date, createdById: user.id },
  });
  const money = formatMoney(amount, group.currency);
  await logActivity(
    groupId,
    user,
    direction === "in" ? `recorded ${member.name} adding ${money} to the group fund` : `recorded ${member.name} taking ${money} out of the group fund`,
  );
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}?tab=fund`);
}

export async function deleteFundEntry(groupId: string, entryId: string) {
  const { user, group } = await requireMembership(groupId);
  const entry = await db.fundEntry.findFirst({ where: { id: entryId, groupId }, include: { member: true } });
  if (!entry) return;
  await db.fundEntry.delete({ where: { id: entryId } });
  const money = formatMoney(Math.abs(entry.amount), group.currency);
  await logActivity(groupId, user, `deleted ${entry.member.name}'s fund ${entry.amount > 0 ? "deposit" : "withdrawal"} of ${money}`);
  revalidatePath(`/groups/${groupId}`, "layout");
}
