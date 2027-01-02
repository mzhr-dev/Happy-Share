"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMembership, logActivity } from "@/lib/access";
import { notifyGroup } from "@/lib/notify";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { memberBalance } from "@/lib/group-data";
import { CURRENCIES } from "@/lib/money";
import type { FormState } from "@/lib/form-state";
import { isGroupKind, kindLabel } from "@/lib/group-kinds";
import { officeBills } from "@/lib/office-data";
import { monthKey, shiftMonth } from "@/lib/report";
import { canActOn, canManage, ROLES, type Role } from "@/lib/roles";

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

  const kind = isGroupKind(formData.get("kind")) ? String(formData.get("kind")) : "split";
  const group = await db.group.create({
    data: {
      kind,
      // In an office the admin or a manager checks what staff add, and decides who is in it.
      ...(kind === "office" ? { requireApproval: true, membersCanAddPeople: false } : {}),
      name: parsed.data.name,
      currency: parsed.data.currency,
      icon: String(formData.get("icon") ?? "").slice(0, 16),
      inviteCode: newInviteCode(),
      members: {
        create: [
          { name: user.name, userId: user.id, role: "admin" },
          ...others.map((name) => ({ name })),
        ],
      },
    },
  });
  await logActivity(group.id, user, `created the group "${group.name}"`, { kind: "group", forAll: true });
  redirect(`/groups/${group.id}`);
}

export async function updateGroup(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member, group } = await requireMembership(groupId);
  if (!canManage(member.role)) return { error: "Only an admin or manager can change these settings." };
  const parsed = z
    .object({ name: nameField, currency: currencyField, icon: z.string().max(16) })
    .safeParse({ name: formData.get("name"), currency: formData.get("currency"), icon: String(formData.get("icon") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = {
    ...parsed.data,
    requireApproval: formData.get("requireApproval") === "on",
    membersCanAddPeople: formData.get("membersCanAddPeople") === "on",
    // Older versions of the app don't send these two: they stay as they are.
    membersSeeAll: formData.has("kind") ? formData.get("membersSeeAll") === "on" : group.membersSeeAll,
    kind: isGroupKind(formData.get("kind")) ? String(formData.get("kind")) : group.kind,
  };
  // An office keeps its own kind of book, so there's no way back from it.
  if (group.kind === "office" && data.kind !== "office") return { error: "An office group can't be changed into another type." };
  const becomesOffice = data.kind === "office" && group.kind !== "office";
  if (becomesOffice && member.role !== "admin") return { error: "Only an admin can turn this group into an office." };
  if (becomesOffice) Object.assign(data, { requireApproval: true, membersCanAddPeople: false });
  await db.$transaction([...(becomesOffice ? await officeBills(groupId) : []), db.group.update({ where: { id: groupId }, data })]);
  const changes = [
    data.name !== group.name && `name "${data.name}"`,
    data.currency !== group.currency && `currency ${data.currency}`,
    data.icon !== group.icon && "icon",
    data.requireApproval !== group.requireApproval && (data.requireApproval ? "members' changes now need approval" : "members' changes no longer need approval"),
    data.membersCanAddPeople !== group.membersCanAddPeople && (data.membersCanAddPeople ? "members can add people" : "only admins and managers add people"),
    data.membersSeeAll !== group.membersSeeAll && (data.membersSeeAll ? "members see everyone's expenses" : "members see only their own expenses"),
    data.kind !== group.kind && `type ${kindLabel(data.kind)}`,
  ].filter(Boolean);
  if (changes.length) await logActivity(groupId, user, `updated group settings (${changes.join(", ")})`, { kind: "group", forAll: true });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function addMember(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member: me, group } = await requireMembership(groupId);
  if (!group.membersCanAddPeople && !canManage(me.role)) return { error: "Only an admin or manager can add people to this group." };
  const parsed = nameField.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const count = await db.member.count({ where: { groupId, active: true } });
  if (count >= 100) return { error: "A group can have at most 100 members." };
  await db.member.create({ data: { groupId, name: parsed.data } });
  await logActivity(groupId, user, `added ${parsed.data} to the group`, { kind: "people", forAll: true });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function renameMember(groupId: string, memberId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member: me } = await requireMembership(groupId);
  const target = await db.member.findFirst({ where: { id: memberId, groupId } });
  if (!target) return { error: "Member not found." };
  if (target.id !== me.id && !canActOn(me.role, target.role)) return { error: "You can't rename this person." };
  const parsed = nameField.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.member.update({ where: { id: memberId }, data: { name: parsed.data } });
  await logActivity(groupId, user, `renamed ${target.name} to ${parsed.data}`, { kind: "people", forAll: true });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function removeMember(groupId: string, memberId: string): Promise<FormState> {
  const { user, member: me, group } = await requireMembership(groupId);
  const target = await db.member.findFirst({ where: { id: memberId, groupId, active: true } });
  if (!target) return { error: "Member not found." };
  if (!canActOn(me.role, target.role)) return { error: "You can't remove this person." };
  if (target.id === me.id) return { error: "You can't remove yourself." };
  // In an office, what someone still has to get or give stays on their pay after they leave.
  const balance = group.kind === "office" ? 0 : await memberBalance(groupId, memberId);
  if (balance !== 0) return { error: `${target.name} still owes or is owed money. Settle up first.` };

  const used =
    (await db.expensePayer.count({ where: { memberId } })) +
    (await db.expenseSplit.count({ where: { memberId } })) +
    (await db.settlement.count({ where: { OR: [{ fromMemberId: memberId }, { toMemberId: memberId }] } })) +
    (await db.fundEntry.count({ where: { memberId } })) + // old group-fund records
    (await db.message.count({ where: { memberId } })) + // chat messages keep their author
    (await db.salaryRate.count({ where: { memberId } })) +
    (await db.salaryEntry.count({ where: { memberId } })) +
    (await db.staffShare.count({ where: { memberId } })) +
    (await db.income.count({ where: { memberId } }));
  // Keep people who appear in old expenses (marked inactive) so history stays correct.
  if (used > 0) {
    // Someone who leaves an office earns nothing from next month on; what they're still owed stays.
    const fromMonth = shiftMonth(monthKey(new Date()), 1);
    if (await db.salaryRate.count({ where: { memberId } }))
      await db.salaryRate.upsert({ where: { memberId_fromMonth: { memberId, fromMonth } }, create: { groupId, memberId, fromMonth, amount: 0 }, update: { amount: 0 } });
    await db.member.update({ where: { id: memberId }, data: { active: false, userId: null } });
  } else await db.member.delete({ where: { id: memberId } });
  await logActivity(groupId, user, `removed ${target.name} from the group`, { kind: "people", forAll: true });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

export async function resetInviteLink(groupId: string): Promise<FormState> {
  const { user, member } = await requireMembership(groupId);
  if (!canManage(member.role)) return { error: "Only an admin or manager can reset the invite link." };
  await db.group.update({ where: { id: groupId }, data: { inviteCode: newInviteCode() } });
  await logActivity(groupId, user, "reset the invite link", { kind: "group", forAll: true });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}

/** Admins give people a role. A group always keeps at least one admin. */
export async function setRole(groupId: string, memberId: string, role: string): Promise<FormState> {
  const { user, member: me } = await requireMembership(groupId);
  if (me.role !== "admin") return { error: "Only an admin can change roles." };
  if (!ROLES.some((r) => r.key === role)) return { error: "Pick a role." };
  const target = await db.member.findFirst({ where: { id: memberId, groupId, active: true } });
  if (!target) return { error: "Member not found." };
  if (role === "admin" && !target.userId) return { error: `${target.name} needs to join with the invite link before they can be an admin. You can make them a manager now.` };
  if (target.role === "admin" && role !== "admin") {
    const admins = await db.member.count({ where: { groupId, active: true, role: "admin" } });
    if (admins <= 1) return { error: "A group needs at least one admin. Make someone else admin first." };
  }
  if (target.role === role) return {};
  await db.member.update({ where: { id: memberId }, data: { role: role as Role } });
  const roleWords = role === "admin" ? "an admin" : role === "manager" ? "a manager" : "a member";
  await logActivity(groupId, user, `made ${target.name} ${roleWords}`, { kind: "people", forAll: true });
  if (target.userId)
    await notifyGroup(groupId, user.id, {
      kind: "role",
      only: [target.userId],
      url: `/groups/${groupId}`,
      body: () => `${user.name} made you ${roleWords} of this group`,
    });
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
    await logActivity(group.id, user, `joined the group as ${claimed?.name}`, { kind: "people", forAll: true });
    await notifyGroup(group.id, user.id, { kind: "member", url: `/groups/${group.id}`, body: () => `${user.name} joined the group as ${claimed?.name}` });
  } else if (existing) {
    await db.member.update({ where: { id: existing.id }, data: { active: true, name: user.name } });
    await logActivity(group.id, user, "re-joined the group", { kind: "people", forAll: true });
  } else {
    await db.member.create({ data: { groupId: group.id, name: user.name, userId: user.id } });
    await logActivity(group.id, user, "joined the group", { kind: "people", forAll: true });
    await notifyGroup(group.id, user.id, { kind: "member", url: `/groups/${group.id}`, body: () => `${user.name} joined the group` });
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
