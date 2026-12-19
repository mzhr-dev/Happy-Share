"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMembership, logActivity } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { memberBalance } from "@/lib/group-data";
import { CURRENCIES } from "@/lib/money";
import type { FormState } from "@/lib/form-state";

const newInviteCode = () => randomBytes(6).toString("base64url");
const nameField = z.string().trim().min(1, "Please enter a name.").max(60, "Name is too long.");
const currencyField = z.string().refine((c) => c in CURRENCIES, "Pick a currency.");

export async function createGroup(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = z
    .object({ name: nameField, currency: currencyField, others: z.string().max(2000) })
    .safeParse({
      name: formData.get("name"),
      currency: formData.get("currency"),
      others: formData.get("others") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const others = [
    ...new Set(
      parsed.data.others
        .split(/[\n,]/)
        .map((s) => s.trim().slice(0, 60))
        .filter(Boolean),
    ),
  ].slice(0, 50);

  const group = await db.group.create({
    data: {
      name: parsed.data.name,
      currency: parsed.data.currency,
      inviteCode: newInviteCode(),
      members: {
        create: [
          { name: user.name, userId: user.id, role: "admin" },
          ...others.map((name) => ({ name })),
        ],
      },
    },
  });
  await logActivity(group.id, user, `created the group "${group.name}"`);
  redirect(`/groups/${group.id}`);
}

export async function updateGroup(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member } = await requireMembership(groupId);
  if (member.role !== "admin") return { error: "Only a group admin can change these settings." };
  const parsed = z
    .object({ name: nameField, currency: currencyField })
    .safeParse({ name: formData.get("name"), currency: formData.get("currency") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.group.update({ where: { id: groupId }, data: parsed.data });
  await logActivity(groupId, user, `updated group settings (name "${parsed.data.name}", currency ${parsed.data.currency})`);
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function addMember(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireMembership(groupId);
  const parsed = nameField.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const count = await db.member.count({ where: { groupId, active: true } });
  if (count >= 100) return { error: "A group can have at most 100 members." };
  await db.member.create({ data: { groupId, name: parsed.data } });
  await logActivity(groupId, user, `added ${parsed.data} to the group`);
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function renameMember(groupId: string, memberId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member: me } = await requireMembership(groupId);
  const target = await db.member.findFirst({ where: { id: memberId, groupId } });
  if (!target) return { error: "Member not found." };
  if (me.role !== "admin" && target.id !== me.id) return { error: "Only an admin can rename other people." };
  const parsed = nameField.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.member.update({ where: { id: memberId }, data: { name: parsed.data } });
  await logActivity(groupId, user, `renamed ${target.name} to ${parsed.data}`);
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function removeMember(groupId: string, memberId: string): Promise<FormState> {
  const { user, member: me } = await requireMembership(groupId);
  if (me.role !== "admin") return { error: "Only a group admin can remove people." };
  const target = await db.member.findFirst({ where: { id: memberId, groupId, active: true } });
  if (!target) return { error: "Member not found." };
  if (target.id === me.id) return { error: "You can't remove yourself." };
  const balance = await memberBalance(groupId, memberId);
  if (balance !== 0) return { error: `${target.name} still owes or is owed money. Settle up first.` };

  const used =
    (await db.expensePayer.count({ where: { memberId } })) +
    (await db.expenseSplit.count({ where: { memberId } })) +
    (await db.settlement.count({ where: { OR: [{ fromMemberId: memberId }, { toMemberId: memberId }] } })) +
    (await db.fundEntry.count({ where: { memberId } })); // old group-fund records
  // Keep people who appear in old expenses (marked inactive) so history stays correct.
  if (used > 0) await db.member.update({ where: { id: memberId }, data: { active: false, userId: null } });
  else await db.member.delete({ where: { id: memberId } });
  await logActivity(groupId, user, `removed ${target.name} from the group`);
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function resetInviteLink(groupId: string): Promise<FormState> {
  const { user, member } = await requireMembership(groupId);
  if (member.role !== "admin") return { error: "Only a group admin can reset the invite link." };
  await db.group.update({ where: { id: groupId }, data: { inviteCode: newInviteCode() } });
  await logActivity(groupId, user, "reset the invite link");
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

/** Join through an invite link, either as a new member or by claiming a name already in the group. */
export async function joinGroup(code: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const group = await db.group.findUnique({ where: { inviteCode: code } });
  if (!group) return { error: "This invite link is no longer valid. Ask for a new one." };

  const existing = await db.member.findFirst({ where: { groupId: group.id, userId: user.id } });
  if (existing?.active) redirect(`/groups/${group.id}`);

  const claimId = String(formData.get("claim") ?? "");
  if (claimId) {
    // Only a name-only member (no account yet) can be claimed, and only one at a time.
    const result = await db.member.updateMany({
      where: { id: claimId, groupId: group.id, userId: null, active: true },
      data: { userId: user.id },
    });
    if (result.count === 0) return { error: "Someone already joined as that person. Pick another or join as new." };
    if (existing) await db.member.delete({ where: { id: existing.id } }).catch(() => {});
    const claimed = await db.member.findUnique({ where: { id: claimId } });
    await logActivity(group.id, user, `joined the group as ${claimed?.name}`);
  } else if (existing) {
    await db.member.update({ where: { id: existing.id }, data: { active: true, name: user.name } });
    await logActivity(group.id, user, "re-joined the group");
  } else {
    await db.member.create({ data: { groupId: group.id, name: user.name, userId: user.id } });
    await logActivity(group.id, user, "joined the group");
  }
  redirect(`/groups/${group.id}`);
}

/** Adds two sample groups to try the app with (see lib/sample-data). */
export async function addSampleGroups(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const currency = String(formData.get("currency") ?? "USD");
  const existing = await db.member.count({ where: { userId: user.id, active: true, group: { name: { startsWith: "Sample: " } } } });
  if (existing > 0) return { error: "You already have sample groups. Delete them first to add fresh ones." };
  const { createSampleGroups } = await import("@/lib/sample-data");
  const first = await createSampleGroups(user, currency in CURRENCIES ? currency : "USD");
  revalidatePath("/groups");
  redirect(`/groups/${first}`);
}

/** Deletes a whole group and everything in it. Admins only. */
export async function deleteGroup(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { member, group } = await requireMembership(groupId);
  if (member.role !== "admin") return { error: "Only a group admin can delete the group." };
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== group.name.trim().toLowerCase()) {
    return { error: "Type the group's name exactly to confirm." };
  }
  await db.$transaction([
    db.expensePayer.deleteMany({ where: { expense: { groupId } } }),
    db.expenseSplit.deleteMany({ where: { expense: { groupId } } }),
    db.settlement.deleteMany({ where: { groupId } }),
    db.fundEntry.deleteMany({ where: { groupId } }),
    db.group.delete({ where: { id: groupId } }),
  ]);
  revalidatePath("/groups");
  redirect("/groups");
}
