"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { logActivity, requireMembership } from "@/lib/access";
import { TOTAL, totalLimit } from "@/lib/budget";
import { CATEGORIES } from "@/lib/categories";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { formatMoney, toMinor } from "@/lib/money";
import { canManage } from "@/lib/roles";

/** Saves a home's monthly budget: a field for the total and one per category. Empty means no limit. */
export async function saveBudget(groupId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { user, member: me, group } = await requireMembership(groupId);
  if (group.kind !== "home") notFound();
  if (!canManage(me.role)) return { error: "Only an admin or manager can change the budget." };
  const limits = new Map<string, number>();
  for (const key of [TOTAL, ...Object.keys(CATEGORIES)]) {
    const text = String(formData.get(key) ?? "").trim();
    if (!text) continue;
    const amount = toMinor(text);
    if (amount === null || amount < 0 || amount > 2_000_000_000) return { error: `Enter a valid amount for ${key === TOTAL ? "the whole month" : CATEGORIES[key]!.label}.` };
    if (amount > 0) limits.set(key, amount);
  }
  await db.$transaction([
    db.budget.deleteMany({ where: { groupId } }),
    db.budget.createMany({ data: [...limits].map(([category, amount]) => ({ groupId, category, amount })) }),
  ]);
  const total = totalLimit(limits);
  await logActivity(groupId, user, total ? `set the home budget to ${formatMoney(total, group.currency)} a month` : "removed the home budget", { kind: "budget" });
  revalidatePath(`/groups/${groupId}`, "layout");
  return {};
}
