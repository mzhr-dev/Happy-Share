import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { viewerOf } from "@/lib/privacy";
import { canManage, needsApproval } from "@/lib/roles";
import { loadGroupSummary } from "@/lib/group-data";
import { toMajorString } from "@/lib/money";
import { SettleForm } from "./form";

export const metadata = { title: "Settle up" };

export default async function SettlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string; amount?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { member, group } = await requireMembership(id);
  const data = await loadGroupSummary(id, viewerOf(member));
  const people = data.members.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name }))
    .sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id));
  const ids = new Set(people.map((p) => p.id));

  // Default: the first suggested payment that involves me, else the first suggestion.
  const suggestion = data.transfers.find((t) => t.from === member.id || t.to === member.id) ?? data.transfers[0];
  const from = sp.from && ids.has(sp.from) ? sp.from : suggestion?.from ?? member.id;
  const to = sp.to && ids.has(sp.to) ? sp.to : suggestion?.to ?? people.find((p) => p.id !== from)?.id ?? "";
  const amount = sp.amount ?? (suggestion && !sp.from ? toMajorString(suggestion.amount) : "");

  return (
    <>
      <PageHeader title="Settle up" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 py-4">
        <p className="mb-4 text-sm text-slate-600">
          Once money is handed over (cash, bank transfer or a payment app), save it here so Paynest takes it off what they owe.
        </p>
        <SettleForm groupId={id} people={people} meId={member.id} currency={group.currency} defaults={{ from, to, amount }} ownOnly={!canManage(member.role)} approval={needsApproval(group, member.role)} />
      </main>
    </>
  );
}
