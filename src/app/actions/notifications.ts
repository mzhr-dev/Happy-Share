"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pushKeys } from "@/lib/notify";

export async function markAllRead() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/groups");
  revalidatePath("/loans");
}

const Sub = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Remembers that this phone wants notifications for the signed-in person. */
export async function savePushSubscription(input: unknown): Promise<{ error?: string }> {
  const user = await requireUser();
  const parsed = Sub.safeParse(input);
  if (!parsed.success) return { error: "This device sent something unexpected. Try again." };
  // Only the push services browsers really use.
  const host = new URL(parsed.data.endpoint).hostname;
  if (!/(^|\.)(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/.test(host))
    return { error: "This browser's notification service isn't supported." };
  const { endpoint, keys } = parsed.data;
  await db.pushSubscription.upsert({
    where: { endpoint },
    update: { userId: user.id, p256dh: keys.p256dh, auth: keys.auth },
    create: { userId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth },
  });
  return {};
}

export async function removePushSubscription(endpoint: string) {
  const user = await requireUser();
  await db.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
}

/** The public half of the notification key, which phones need to sign up. */
export async function getPushKey(): Promise<string | null> {
  await requireUser();
  return pushKeys()?.publicKey ?? null;
}
