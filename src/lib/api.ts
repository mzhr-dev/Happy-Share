import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { db } from "./db";

/**
 * Helpers for the JSON API used by the Paynest phone app. The app sends its
 * Clerk session token as "Authorization: Bearer …"; clerkMiddleware checks it,
 * so getCurrentUser works exactly as it does for the website.
 */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function apiUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in again.");
  return user;
}

/** The signed-in person's membership in a group, or 404 (same rule as the website). */
export async function apiMembership(groupId: string) {
  const user = await apiUser();
  const member = await db.member.findFirst({ where: { groupId, userId: user.id, active: true }, include: { group: true } });
  if (!member) throw new ApiError(404, "Group not found.");
  return { user, member, group: member.group };
}

/** Runs a handler and turns errors into JSON with the right status. */
export async function json<T>(run: () => Promise<T>) {
  try {
    return NextResponse.json(await run(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("api error", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
