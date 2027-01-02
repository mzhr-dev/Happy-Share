import { useLocalSearchParams } from "expo-router";
import { toMajorString } from "@shared/money";
import { canManage } from "@shared/roles";
import { firstDueFrom, type Frequency } from "@shared/schedule";
import { FormScreen } from "@/components/form-screen";
import { officeTeam, useOfficeExpenseForm } from "@/components/office/expense-form";
import { ExpenseFormSkeleton } from "@/components/skeletons";
import { LoadError, T } from "@/components/ui";
import { FORM_MAX_AGE, useApi, type GroupResponse, type RecurringResponse } from "@/lib/api";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** Change an office's repeating expense from its next date on. */
export default function Bill() {
  const { id, bid } = useLocalSearchParams<{ id: string; bid: string }>();
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  const q = useApi<RecurringResponse>(`/api/v1/groups/${id}/recurring`, { maxAge: FORM_MAX_AGE });
  const bill = q.data?.bills.find((b) => b.id === bid);
  if (g.data && bill && canManage(g.data.me.role)) return <Form id={id} g={g.data} b={bill} />;
  const error = q.error || g.error || (q.data && g.data ? "This repeating expense was stopped." : null);
  return error ? <LoadError error={error} onRetry={() => (q.reload(), g.reload())} /> : <ExpenseFormSkeleton title="Repeating expense" />;
}

function Form({ id, g, b }: { id: string; g: GroupResponse; b: RecurringResponse["bills"][number] }) {
  const t = useTheme();
  const people = officeTeam(g);
  const f = useOfficeExpenseForm({
    groupId: id,
    currency: g.group.currency,
    people,
    meId: g.me.memberId,
    manages: true,
    approval: false,
    billId: b.id,
    start: {
      description: b.description,
      amount: toMajorString(b.amount),
      category: b.category,
      date: firstDueFrom(new Date(b.nextDate), b.frequency as Frequency, b.dayOfMonth).toISOString().slice(0, 10),
      payerId: b.payers[0] ?? g.me.memberId,
      ownMoney: !!b.ownMoney,
      percent: b.staffPercent ?? 0,
      members: (b.staff ?? []).map((s) => s.memberId).filter((m) => people.some((p) => p.id === m)),
      repeat: b.frequency as Frequency,
    },
    onDone: () => goTo(`/groups/${id}?tab=repeating`, `/groups/${id}`),
  });
  return (
    <FormScreen title="Repeating expense" subtitle={g.group.name} label={f.label} onSave={f.submit} busy={f.busy} error={f.error} fallback={`/groups/${id}`}>
      <T size={14} color={t.slate600} style={{ marginBottom: 16 }}>
        Changes count from the next time it&apos;s added. What&apos;s already in the ledger stays.
      </T>
      {f.body}
    </FormScreen>
  );
}
