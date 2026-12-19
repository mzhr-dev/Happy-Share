import { useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";
import { needsApproval } from "@shared/roles";
import { useExpenseForm } from "@/components/expense-form";
import { BottomAction, LoadError, Page, PageHeader, Screen, Skeleton } from "@/components/ui";
import { useApi, type GroupResponse } from "@/lib/api";
import { goTo } from "@/lib/nav";

/** Add expense: the same form as the website, with the big green button pinned at the bottom. */
export default function NewExpense() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <Skeleton variant="page" />;
  return <Form id={id} data={q.data} />;
}

function Form({ id, data }: { id: string; data: GroupResponse }) {
  const meId = data.me.memberId;
  const people = data.members.filter((m) => m.active).sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const f = useExpenseForm({
    groupId: id,
    currency: data.group.currency,
    people,
    meId,
    approval: needsApproval(data.group, data.me.role),
    onDone: (go) => goTo(go, `/groups/${id}`),
  });
  return (
    <Page>
      <PageHeader title="Add expense" subtitle={data.group.name} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen bottom={130}>{f.body}</Screen>
        <BottomAction label={f.label} icon={null} onPress={f.submit} busy={f.busy} />
      </KeyboardAvoidingView>
    </Page>
  );
}
