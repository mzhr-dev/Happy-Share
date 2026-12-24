import { currentUser } from "@clerk/nextjs/server";
import { apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";
import { getOnboarding } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

/** If the name or main email was changed on the profile screen, use them in Paynest too. */
async function syncProfile(user: { id: string; name: string; email: string }) {
  let { name, email } = user;
  try {
    const cu = await currentUser();
    const newName = [cu?.firstName, cu?.lastName].filter(Boolean).join(" ").trim();
    const newEmail = cu?.primaryEmailAddress?.emailAddress?.toLowerCase();
    const data: { name?: string; email?: string } = {};
    if (newName && newName !== name) data.name = newName;
    // Only take the new email if no other Paynest account uses it.
    if (newEmail && newEmail !== email && !(await db.user.findUnique({ where: { email: newEmail }, select: { id: true } }))) data.email = newEmail;
    if (data.name || data.email) {
      await db.user.update({ where: { id: user.id }, data });
      name = data.name ?? name;
      email = data.email ?? email;
    }
  } catch {
    // Stays as it is.
  }
  return { name, email };
}

/** Who is signed in, and how many notifications they haven't seen. */
export function GET(req: Request) {
  return json(async () => {
    const user = await apiUser();
    const { name, email } = new URL(req.url).searchParams.has("sync") ? await syncProfile(user) : user;
    const [unread, start] = await Promise.all([db.notification.count({ where: { userId: user.id, readAt: null } }), getOnboarding(user.id)]);
    return { user: { id: user.id, name, email }, unread, start };
  });
}
