import { currentUser } from "@clerk/nextjs/server";
import { apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";
import { getOnboarding } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

/** If the name was changed on the profile page, use the new name in Paynest too (as the website's account page does). */
async function syncName(user: { id: string; name: string }) {
  try {
    const cu = await currentUser();
    const name = [cu?.firstName, cu?.lastName].filter(Boolean).join(" ").trim();
    if (name && name !== user.name) {
      await db.user.update({ where: { id: user.id }, data: { name } });
      return name;
    }
  } catch {
    // Name stays as it is.
  }
  return user.name;
}

/** Who is signed in, and how many notifications they haven't seen. */
export function GET(req: Request) {
  return json(async () => {
    const user = await apiUser();
    const name = new URL(req.url).searchParams.has("sync") ? await syncName(user) : user.name;
    const [unread, start] = await Promise.all([db.notification.count({ where: { userId: user.id, readAt: null } }), getOnboarding(user.id)]);
    return { user: { id: user.id, name, email: user.email }, unread, start };
  });
}
