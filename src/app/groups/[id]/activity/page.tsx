import { EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { activityWhere, viewerOf } from "@/lib/privacy";

export const metadata = { title: "Change history" };

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { group, member } = await requireMembership(id);
  const items = await db.activity.findMany({ where: { groupId: id, ...activityWhere(member) }, orderBy: { createdAt: "desc" }, take: 300 });
  return (
    <>
      <PageHeader title="Change history" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 py-4">
        <p className="mb-3 text-sm text-slate-600">{viewerOf(member) ? "Changes that involve you, and who made them." : "Every add, edit and delete in this group, and who made it."}</p>
        {items.length === 0 ? (
          <EmptyState icon="🕘" title="Nothing yet" />
        ) : (
          <ul className="card divide-y divide-slate-100">
            {items.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="text-[15px]"><span className="font-semibold">{a.actorName}</span> {a.message}</div>
                <div className="text-xs text-slate-500">
                  {a.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
