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

export async function logActivity(groupId: string, actor: { id: string; name: string }, message: string) {
  await db.activity.create({ data: { groupId, userId: actor.id, actorName: actor.name, message } });
}
