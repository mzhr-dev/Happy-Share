import { headers } from "next/headers";
import { GroupTile } from "@/components/icon-picker";
import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { loadGroupSummary } from "@/lib/group-data";
import { CURRENCIES } from "@/lib/money";
import { viewerOf } from "@/lib/privacy";
import { canActOn, canManage } from "@/lib/roles";
import { DeleteGroupForm } from "./delete-group";
import { MakeOffice } from "./make-office";
import { AddMemberForm, GroupSettingsForm, InviteBox, MemberRow } from "./forms";

export const metadata = { title: "Group settings" };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  const viewer = viewerOf(me);
  const data = await loadGroupSummary(id, viewer);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const inviteUrl = `${proto}://${host}/join/${group.inviteCode}`;
  const isAdmin = me.role === "admin";
  const manages = canManage(me.role);
  const canAddPeople = manages || group.membersCanAddPeople;
  const active = data.members
    .filter((m) => m.active)
    .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id));

  return (
    <>
      <PageHeader title={group.kind === "office" ? "Office settings" : "Group settings"} back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl space-y-7 px-4 py-4 pb-16 sm:px-6">
        <section>
          <h2 className="mb-2 section-title">Group</h2>
          {manages ? (
            <GroupSettingsForm
              groupId={id}
              name={group.name}
              currency={group.currency}
              icon={group.icon}
              requireApproval={group.requireApproval}
              membersCanAddPeople={group.membersCanAddPeople}
              membersSeeAll={group.membersSeeAll}
              kind={group.kind}
            />
          ) : (
            <div className="card space-y-3 p-4 text-[15px]">
              <div className="flex items-center gap-3">
                <GroupTile name={group.name} icon={group.icon} size="sm" />
                <div>
                  <div className="font-semibold">{group.name}</div>
                  <div className="text-sm text-slate-500">{CURRENCIES[group.currency]?.label ?? group.currency}</div>
                </div>
              </div>
              <p className="text-sm text-slate-600">
                {viewer ? "You see only the expenses, payments and balance that involve you. " : ""}{group.requireApproval ? "Your expenses and payments are sent to an admin or manager for approval." : "Your expenses and payments are added straight away."}{" "}
                Only an admin or manager can change these settings.
              </p>
            </div>
          )}
        </section>

        {canAddPeople && (
          <section>
            <h2 className="mb-2 section-title">Invite people</h2>
            <InviteBox groupId={id} url={inviteUrl} groupName={group.name} canReset={manages} />
          </section>
        )}

        <section>
          <h2 className="mb-1 section-title">{group.kind === "office" ? "Roles" : "People"} ({active.length})</h2>
          <p className="mb-2 text-sm text-slate-500">
            {isAdmin ? group.kind === "office" ? "Tap ⋯ next to someone to change their role or remove them. Jobs and pay are under Staff." : "Tap ⋯ next to someone to change their role, rename or remove them. Managers can run the group with you." : "Admins and managers run the group and approve changes."}
          </p>
          <ul className="card divide-y divide-slate-100">
            {active.map((m) => (
              <MemberRow
                key={m.id}
                groupId={id}
                member={{ id: m.id, name: m.name, role: m.role, hasAccount: !!m.userId }}
                balance={group.kind === "office" ? null : data.balances.get(m.id) ?? (viewer ? null : 0)}
                currency={group.currency}
                isMe={m.id === me.id}
                canEdit={m.id === me.id || canActOn(me.role, m.role)}
                canRemove={m.id !== me.id && canActOn(me.role, m.role)}
                canSetRole={isAdmin}
              />
            ))}
          </ul>
          {canAddPeople && group.kind !== "office" && (
            <div className="mt-3">
              <AddMemberForm groupId={id} />
            </div>
          )}
        </section>

        {isAdmin && group.kind !== "office" && (
          <section id="make-office" className="scroll-mt-24">
            <h2 className="mb-2 section-title">Turn into an office</h2>
            <MakeOffice groupId={id} name={group.name} />
          </section>
        )}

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
