import { useLocalSearchParams } from "expo-router";
import { Balances } from "@/components/group-balances";
import { LoansBones } from "@/components/skeletons";
import { LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useApi, type GroupResponse } from "@/lib/api";
import { useTheme } from "@/lib/theme";

/** What people in an office still owe each other from before it was one. */
export default function OldBalances() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  const d = q.data;
  if (!d && q.error) return <LoadError error={q.error} onRetry={q.reload} />;
  return (
    <Page>
      <PageHeader title="Old balances" subtitle={d?.group.name} fallback={`/groups/${id}`} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <T size={15} color={t.slate600} style={{ marginBottom: 20 }}>
          From before this group became an office. Settle them like before; new office expenses don&apos;t add to them.
        </T>
        {d ? <Balances data={d} id={id} cur={d.group.currency} meId={d.me.memberId} name={(mid) => (mid === d.me.memberId ? "You" : d.members.find((m) => m.id === mid)?.name ?? "Someone")} /> : <LoansBones />}
      </Screen>
    </Page>
  );
}
