import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

type AppUser = { id: string; name: string; email: string };
const select = { id: true, name: true, email: true } as const;

/**
 * Clerk decides who is signed in. We keep our own User row (linked by clerkId)
 * because groups, expenses and payments point at it.
 */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const { userId: clerkId } = await auth();
  if (!clerkId) return null;

  const linked = await db.user.findUnique({ where: { clerkId }, select });
  if (linked) return linked;

  // First visit with this Clerk account: link it to our database.
  const cu = await currentUser();
  if (!cu) return null;
  const primary = cu.emailAddresses.find((e) => e.id === cu.primaryEmailAddressId);
  // Only a verified email may take over an existing account with that email.
  if (!primary || primary.verification?.status !== "verified") return null;
  const email = primary.emailAddress.trim().toLowerCase();
  const name =
    [cu.firstName, cu.lastName].filter(Boolean).join(" ").trim() || cu.username || email.split("@")[0];

  try {
    return await db.user.upsert({
      where: { email },
      update: { clerkId },
      create: { clerkId, email, name },
      select,
    });
  } catch (e) {
    // Two requests linked the same account at the same moment: use the winner.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return db.user.findUnique({ where: { clerkId }, select });
    }
    throw e;
  }
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Only allow redirects within this site after logging in. */
export function safeNext(next: string | undefined, fallback = "/groups") {
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
