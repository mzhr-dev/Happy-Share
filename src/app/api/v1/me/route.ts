import { apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Who is signed in, and how many notifications they haven't seen. */
export function GET() {
  return json(async () => {
    const user = await apiUser();
    const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
    return { user, unread };
  });
}
