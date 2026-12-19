"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

type Result = { error?: string; ok?: boolean } | undefined;

/**
 * Deletes the signed-in person's account.
 * - Groups nobody else has joined are deleted with everything in them.
 * - In shared groups their name stays on past expenses so everyone else's
 *   balances stay correct, but it is no longer linked to any account or email.
 * - Their Paynest login (Clerk) is deleted last.
 */
export async function deleteAccount(_: Result, formData: FormData): Promise<Result> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    return { error: "Type DELETE in the box to confirm." };
  }
  const { userId: clerkId } = await auth();

  const mine = await db.member.findMany({ where: { userId: user.id }, select: { id: true, groupId: true, role: true } });
  const groupIds = mine.map((m) => m.groupId);
  const others = await db.member.findMany({
    where: { groupId: { in: groupIds }, userId: { not: null }, NOT: { userId: user.id }, active: true },
    select: { id: true, groupId: true, role: true },
    orderBy: { createdAt: "asc" },
  });
  const shared = new Set(others.map((o) => o.groupId));
  const solo = groupIds.filter((id) => !shared.has(id));

  // A shared group I ran keeps an admin: the person who joined it first after me.
  const promote = mine
    .filter((m) => m.role === "admin" && shared.has(m.groupId))
    .filter((m) => !others.some((o) => o.groupId === m.groupId && o.role === "admin"))
    .map((m) => others.find((o) => o.groupId === m.groupId)!.id);

  await db.$transaction([
    db.expensePayer.deleteMany({ where: { expense: { groupId: { in: solo } } } }),
    db.expenseSplit.deleteMany({ where: { expense: { groupId: { in: solo } } } }),
    db.settlement.deleteMany({ where: { groupId: { in: solo } } }),
    db.fundEntry.deleteMany({ where: { groupId: { in: solo } } }),
    db.group.deleteMany({ where: { id: { in: solo } } }),
    db.member.updateMany({ where: { id: { in: promote } }, data: { role: "admin" } }),
    db.member.updateMany({ where: { userId: user.id }, data: { role: "member" } }),
    db.activity.updateMany({ where: { userId: user.id }, data: { userId: null } }),
    db.user.delete({ where: { id: user.id } }), // unlinks the remaining memberships
  ]);

  if (clerkId) {
    try {
      await (await clerkClient()).users.deleteUser(clerkId);
    } catch {
      return { error: "Your Paynest data was deleted, but removing your login failed. Please try again." };
    }
  }
  return { ok: true };
}
