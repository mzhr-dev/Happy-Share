"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The welcome tour was finished or skipped: don't show it again by itself. */
export async function finishTour() {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { tourDoneAt: new Date() } });
  revalidatePath("/groups");
}

/** Closes the "Getting started" checklist for good. */
export async function hideStart() {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { startHiddenAt: new Date() } });
  revalidatePath("/groups");
}
