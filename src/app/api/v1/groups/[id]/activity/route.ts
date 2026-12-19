import { apiMembership, json } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Change history: every add, edit and delete. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    await apiMembership(id);
    const items = await db.activity.findMany({ where: { groupId: id }, orderBy: { createdAt: "desc" }, take: 300 });
    return { items: items.map((a) => ({ id: a.id, actorName: a.actorName, message: a.message, createdAt: a.createdAt.toISOString() })) };
  });
}
