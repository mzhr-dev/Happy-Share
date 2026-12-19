import { headers } from "next/headers";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { loadGroupSummary } from "@/lib/group-data";
import { DeleteGroupForm } from "./delete-group";
import { AddMemberForm, GroupSettingsForm, InviteBox, MemberRow } from "./forms";

export const metadata = { title: "People & settings" };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  const data = await loadGroupSummary(id);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const inviteUrl = `${proto}://${host}/join/${group.inviteCode}`;
  const isAdmin = me.role === "admin";
  const active = data.members
    .filter((m) => m.active)
    .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));

  return (
    <>
      <PageHeader title="People & settings" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-4 pb-16">
        <section>
          <h2 className="mb-2 section-title">Invite people</h2>
          <InviteBox groupId={id} url={inviteUrl} groupName={group.name} isAdmin={isAdmin} />
        </section>

        <section>
          <h2 className="mb-2 section-title">People ({active.length})</h2>
          <ul className="card divide-y divide-slate-100">
            {active.map((m) => (
              <MemberRow
                key={m.id}
                groupId={id}
                member={{ id: m.id, name: m.name, role: m.role, hasAccount: !!m.userId }}
                balance={data.balances.get(m.id) ?? 0}
                currency={group.currency}
                isMe={m.id === me.id}
                canEdit={isAdmin || m.id === me.id}
                canRemove={isAdmin && m.id !== me.id}
              />
            ))}
          </ul>
          <div className="mt-3">
            <AddMemberForm groupId={id} />
          </div>
        </section>

        <section>
          <h2 className="mb-2 section-title">Group settings</h2>
          {isAdmin ? (
            <GroupSettingsForm groupId={id} name={group.name} currency={group.currency} />
          ) : (
            <p className="card p-4 text-sm text-slate-600">Only the group admin can rename the group or change its currency.</p>
          )}
        </section>

        {isAdmin && (
          <section id="delete-group" className="scroll-mt-24">
            <h2 className="mb-2 section-title">Delete group</h2>
            <DeleteGroupForm groupId={id} name={group.name} />
          </section>
        )}
      </main>
    </>
  );
}
