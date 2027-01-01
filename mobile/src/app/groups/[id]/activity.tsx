import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { dateFormat } from "@shared/dates";
import { ActivitySkeleton } from "@/components/skeletons";
import { EmptyState, ListCard, LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useApi, type ActivityResponse, type GroupResponse } from "@/lib/api";
import { useTheme } from "@/lib/theme";

/** Change history: every add, edit and delete, so everyone can see who changed what. */
const when = dateFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function Activity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const q = useApi<ActivityResponse>(`/api/v1/groups/${id}/activity`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ActivitySkeleton />;
  return (
    <Page>
      <PageHeader title="Change history" subtitle={g.data?.group.name} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <T size={14} color={t.slate600} style={{ marginBottom: 12 }}>
          {g.data?.own ? "Changes that involve you, and who made them." : "Every add, edit and delete in this group, and who made it."}
        </T>
        {q.data.items.length === 0 ? (
          <EmptyState icon="🕘" title="Nothing yet" />
        ) : (
          <ListCard>
            {q.data.items.map((a) => (
              <View key={a.id} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
                <T size={15}>
                  <T size={15} weight="600">
                    {a.actorName}
                  </T>{" "}
                  {a.message}
                </T>
                <T size={12} color={t.slate500}>
                  {when(a.createdAt)}
                </T>
              </View>
            ))}
          </ListCard>
        )}
      </Screen>
    </Page>
  );
}
