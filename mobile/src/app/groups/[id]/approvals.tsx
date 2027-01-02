import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { dateFormat } from "@shared/dates";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { DecisionChip, RequestButtons } from "@/components/request-buttons";
import { ApprovalsSkeleton } from "@/components/skeletons";
import { Avatar, Card, EmptyState, HAIR, ListCard, LoadError, Page, PageHeader, Screen, SectionTitle, T } from "@/components/ui";
import { useApi, type ApprovalsResponse, type GroupResponse } from "@/lib/api";
import { useTheme, type Palette } from "@/lib/theme";
import { useDecision } from "@/lib/use-decision";

const KIND = (t: Palette): Record<string, { label: string; tone: [string, string] }> => ({
  "expense.create": { label: "New expense", tone: [t.credit100, t.credit800] },
  "income.create": { label: "Income", tone: [t.credit100, t.credit800] },
  "expense.update": { label: "Edit", tone: [t.sky100, t.sky800] },
  "expense.delete": { label: "Delete", tone: [t.debit100, t.debit800] },
  "payment.create": { label: "New payment", tone: [t.credit100, t.credit800] },
  "salary.create": { label: "Salary", tone: [t.amber100, t.amber800] },
  "payment.delete": { label: "Delete payment", tone: [t.debit100, t.debit800] },
});
const STATUS: Record<string, string> = { approved: "Approved", rejected: "Rejected", cancelled: "Taken back" };
const when = dateFormat("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Approvals (admins and managers) or My requests (members). */
export default function Approvals() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const q = useApi<ApprovalsResponse>(`/api/v1/groups/${id}/approvals`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  const data = q.data;
  if (!data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ApprovalsSkeleton />;
  const { manages, pending, done } = data;
  const kinds = KIND(t);
  return (
    <Page>
      <PageHeader title={manages ? "Approvals" : "My requests"} subtitle={g.data?.group.name} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <View style={{ gap: 28 }}>
          {!data.requireApproval && manages && pending.length === 0 && (
            <Card pad={16}>
              <T size={14} color={t.slate600}>
                Approvals are off, so members&apos; changes are added straight away.{" "}
                <T size={14} weight="600" color={t.credit800} style={{ textDecorationLine: "underline" }} onPress={() => router.push(`/groups/${id}/settings`)}>
                  Turn them on in Group settings
                </T>
              </T>
            </Card>
          )}
          <View>
            <SectionTitle style={{ marginBottom: 4 }}>{`Waiting (${pending.length})`}</SectionTitle>
            <T size={14} color={t.slate500} style={{ marginBottom: 12 }}>
              {manages ? "Nothing changes in the group until you approve it." : "An admin or manager will approve or reject these. You can take one back while it waits."}
            </T>
            {pending.length === 0 ? (
              <EmptyState icon="✅" title="All caught up">
                {manages ? "No changes are waiting for approval." : "You have no requests waiting."}
              </EmptyState>
            ) : (
              <View style={{ gap: 12 }}>
                {pending.map((r) => (
                  <RequestCard key={r.id} id={id} requestId={r.id} canDecide={manages} isMine={r.isMine}>
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                      <Avatar name={r.memberName} id={r.memberId} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4 }}>
                          <T size={16} weight="600">
                            {r.isMine ? "You" : r.memberName}
                          </T>
                          <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, backgroundColor: kinds[r.kind]?.tone[0] ?? t.slate100 }}>
                            <T size={11} weight="600" color={kinds[r.kind]?.tone[1] ?? t.slate600} ls={0}>
                              {kinds[r.kind]?.label ?? r.kind}
                            </T>
                          </View>
                          <T size={12} color={t.slate500}>
                            {when(r.createdAt)}
                          </T>
                        </View>
                        <T size={15} weight="500" style={{ marginTop: 4 }}>
                          {r.summary}
                        </T>
                        {r.details.map((d, i) => (
                          <T key={i} size={13} color={t.slate500}>
                            {d}
                          </T>
                        ))}
                      </View>
                    </View>
                  </RequestCard>
                ))}
              </View>
            )}
          </View>
          {done.length > 0 && (
            <View>
              <SectionTitle style={{ marginBottom: 8 }}>Recently handled</SectionTitle>
              <ListCard>
                {done.map((r) => {
                  const [bg, fg] = r.status === "approved" ? [t.credit100, t.credit800] : r.status === "rejected" ? [t.debit100, t.debit800] : [t.slate100, t.slate600];
                  return (
                    <View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T size={15} numberOfLines={1}>
                          {r.summary}
                        </T>
                        <T size={13} color={t.slate500} numberOfLines={1}>
                          {r.isMine ? "Your request" : `${r.memberName}'s request`}
                          {r.decidedBy ? `, by ${r.decidedBy}` : ""}
                          {r.decidedAt ? `, ${when(r.decidedAt)}` : ""}
                        </T>
                      </View>
                      <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: bg }}>
                        <T size={12} weight="600" color={fg} ls={0}>
                          {STATUS[r.status] ?? r.status}
                        </T>
                      </View>
                    </View>
                  );
                })}
              </ListCard>
            </View>
          )}
        </View>
      </Screen>
    </Page>
  );
}

/** One waiting request. A tap answers it at once: the card says so, then fades away as the list updates. */
function RequestCard({ id, requestId, canDecide, isMine, children }: { id: string; requestId: string; canDecide: boolean; isMine: boolean; children: React.ReactNode }) {
  const t = useTheme();
  const { decided, error, decide } = useDecision(id, requestId);
  return (
    <Animated.View exiting={FadeOut.duration(250)} layout={LinearTransition.duration(250)}>
      <Card pad={16}>
        {children}
        {decided ? (
          <View style={{ marginTop: 12, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 12, flexDirection: "row", justifyContent: "flex-end" }}>
            <DecisionChip status={decided} />
          </View>
        ) : (
          <RequestButtons canDecide={canDecide} isMine={isMine} error={error} decide={decide} />
        )}
      </Card>
    </Animated.View>
  );
}
