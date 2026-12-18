import { PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { loadGroupData } from "@/lib/group-data";
import { formatMoney, toMajorString } from "@/lib/money";
import { FundForm } from "./form";

export const metadata = { title: "Group fund" };

export default async function FundEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dir?: string }>;
}) {
  const { id } = await params;
  const dir = (await searchParams).dir === "out" ? "out" : "in";
  const { member, group } = await requireMembership(id);
  const data = await loadGroupData(id);
  const people = data.members
    .filter((m) => m.active)
    .map((m) => ({ id: m.id, name: m.name }))
    .sort((a, b) => Number(b.id === member.id) - Number(a.id === member.id));
  // Pre-fill: what someone should add (if they used more than they put in), or what they have left to take out.
  const suggest = Object.fromEntries(
    people.map((p) => {
      const pos = data.fund.positions.get(p.id) ?? 0;
      return [p.id, { in: pos < 0 ? toMajorString(-pos) : "", out: pos > 0 ? toMajorString(Math.min(pos, data.fund.left)) : "" }];
    }),
  );
  return (
    <>
      <PageHeader title="Group fund" back={`/groups/${id}?tab=fund`} subtitle={`${group.name} · ${formatMoney(data.fund.left, group.currency)} in the fund`} />
      <main className="mx-auto max-w-2xl px-4 py-4">
        <FundForm groupId={id} people={people} meId={member.id} currency={group.currency} dir={dir} suggest={suggest} />
      </main>
    </>
  );
}
