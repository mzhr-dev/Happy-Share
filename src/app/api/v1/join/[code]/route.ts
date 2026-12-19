import { apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** What an invite link points to, before joining. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return json(async () => {
    const user = await apiUser();
    const group = await db.group.findUnique({
      where: { inviteCode: code },
      include: { members: { where: { active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }] } },
    });
    if (!group) return { found: false as const };
    return {
      found: true as const,
      groupId: group.id,
      name: group.name,
      member: group.members.some((m) => m.userId === user.id),
      userName: user.name,
      names: group.members.map((m) => m.name),
      unclaimed: group.members.filter((m) => !m.userId).map((m) => ({ id: m.id, name: m.name })),
    };
  });
}
