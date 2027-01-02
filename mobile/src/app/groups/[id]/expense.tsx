import { useLocalSearchParams } from "expo-router";
import { canManage, needsApproval } from "@shared/roles";
import { FREQUENCIES, type Frequency } from "@shared/schedule";
import { useExpenseForm } from "@/components/expense-form";
import { FormScreen } from "@/components/form-screen";
import { officeTeam, useOfficeExpenseForm } from "@/components/office/expense-form";
import { ExpenseFormSkeleton } from "@/components/skeletons";
import { LoadError } from "@/components/ui";
import { FORM_MAX_AGE, useApi, type GroupResponse } from "@/lib/api";
import { goTo } from "@/lib/nav";

/** Add expense: the same form as the website, with the big green button pinned at the bottom. */
export default function NewExpense() {
  const { id, repeat } = useLocalSearchParams<{ id: string; repeat?: string }>();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ExpenseFormSkeleton />;
  return q.data.group.kind === "office" ? <OfficeForm id={id} data={q.data} repeat={repeat} /> : <Form id={id} data={q.data} />;
}

function Form({ id, data }: { id: string; data: GroupResponse }) {
  const meId = data.me.memberId;
  const people = data.members.filter((m) => m.active).sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const f = useExpenseForm({
    groupId: id,
    currency: data.group.currency,
    people,
    meId,
    groupKind: data.group.kind,
    approval: needsApproval(data.group, data.me.role),
    onDone: (go) => goTo(go, `/groups/${id}`),
    inlineError: false,
  });
  return (
    <FormScreen title="Add expense" subtitle={data.group.name} label={f.label} onSave={f.submit} busy={f.busy} error={f.error}>
      {f.body}
    </FormScreen>
  );
}

function OfficeForm({ id, data, repeat }: { id: string; data: GroupResponse; repeat?: string }) {
  const first = canManage(data.me.role) && FREQUENCIES.includes(repeat as Frequency) ? (repeat as Frequency) : "none";
  const f = useOfficeExpenseForm({
    groupId: id,
    currency: data.group.currency,
    people: officeTeam(data),
    meId: data.me.memberId,
    manages: canManage(data.me.role),
    approval: needsApproval(data.group, data.me.role),
    repeat: first,
    onDone: (go) => goTo(first !== "none" && !go?.includes("sent=1") ? `/groups/${id}?tab=repeating` : go, `/groups/${id}`),
  });
  return (
    <FormScreen title={first === "none" ? "Add expense" : "Add repeating expense"} subtitle={data.group.name} label={f.label} onSave={f.submit} busy={f.busy} error={f.error}>
      {f.body}
    </FormScreen>
  );
}
