import "server-only";
import { db } from "./db";

export type StartStep = { key: "group" | "people" | "expense" | "settle"; done: boolean };
export type Onboarding = {
  /** Show the welcome tour (first visit after signing up). */
  tour: boolean;
  /** The "Getting started" checklist, or null once it is finished or closed. */
  steps: StartStep[] | null;
  /** The group the checklist's links open (their newest real group). */
  groupId: string | null;
};

/**
 * Where a new person is with the basics. Progress comes from what they really did,
 * not from ticking boxes; sample groups ("Sample: …") don't count.
 */
export async function getOnboarding(userId: string): Promise<Onboarding> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, tourDoneAt: true, startHiddenAt: true } });
  const tour = !user.tourDoneAt;
  if (user.startHiddenAt) return { tour, steps: null, groupId: null };
  const real = { userId: user.id, active: true, group: { name: { not: { startsWith: "Sample: " } } } };
  const mine = await db.member.findMany({ where: real, select: { groupId: true }, orderBy: { createdAt: "desc" } });
  const ids = mine.map((m) => m.groupId);
  const [people, expense, settle] = ids.length
    ? await Promise.all([
        db.member.groupBy({ by: ["groupId"], where: { groupId: { in: ids }, active: true }, _count: true }).then((g) => g.some((x) => x._count > 1)),
        db.expense.count({ where: { groupId: { in: ids } }, take: 1 }).then((n) => n > 0),
        db.settlement.count({ where: { groupId: { in: ids } }, take: 1 }).then((n) => n > 0),
      ])
    : [false, false, false];
  const steps: StartStep[] = [
    { key: "group", done: ids.length > 0 },
    { key: "people", done: people },
    { key: "expense", done: expense },
    { key: "settle", done: settle },
  ];
  // All four done: the checklist has done its job.
  if (steps.every((s) => s.done)) return { tour, steps: null, groupId: ids[0] ?? null };
  return { tour, steps, groupId: ids[0] ?? null };
}
