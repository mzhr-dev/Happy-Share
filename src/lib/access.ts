import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUser } from "./auth";
import { db } from "./db";

/**
 * Every group page and action goes through this: the signed-in user must be
 * a member of the group, otherwise the group simply "doesn't exist" for them.
 */
export const requireMembership = cache(async (groupId: string) => {
  const user = await requireUser();
  const member = await db.member.findFirst({
    where: { groupId, userId: user.id, active: true },
    include: { group: true },
  });
  if (!member) notFound();
  return { user, member, group: member.group };
});

/** What an entry is about and who may see it (see lib/privacy.ts). */
export type ActivityInfo = {
  kind: "people" | "group" | "expense" | "payment" | "bill" | "request" | "salary" | "income" | "budget";
  /** Everyone in the group may see it. Otherwise: admins, managers, the person who did it and `members`. */
  forAll?: boolean;
  members?: string[];
  requestId?: string;
  expenseId?: string;
  settlementId?: string;
};

/** Writes one change to the group's history. The group's chat shows it too. */
export async function logActivity(groupId: string, actor: { id: string; name: string }, message: string, info: ActivityInfo) {
  const { kind, forAll = false, members = [], requestId, expenseId, settlementId } = info;
  await db.activity.create({
    data: { groupId, userId: actor.id, actorName: actor.name, message, kind, forAll, memberIds: [...new Set(members)], requestId, expenseId, settlementId },
  });
}
