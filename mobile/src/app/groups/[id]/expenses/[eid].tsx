import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, View, type HostInstance } from "react-native";
import { canManage, needsApproval } from "@shared/roles";
import { useExpenseForm } from "@/components/expense-form";
import { officeTeam, useOfficeExpenseForm } from "@/components/office/expense-form";
import { PrintedReceipt, Receipt, receiptText } from "@/components/paper";
import { ShareFrame } from "@/components/share-frame";
import { useConfirm } from "@/components/sheet";
import { EditBones, ReceiptSkeleton } from "@/components/skeletons";
import { Button, FormError, LoadError, Page, PageHeader, Screen, SectionTitle, T } from "@/components/ui";
import { FORM_MAX_AGE, useAct, useApi, type ExpenseResponse, type GroupResponse } from "@/lib/api";
import { goTo } from "@/lib/nav";
import { sharePicture } from "@/lib/share";
import { useTheme } from "@/lib/theme";

/** One expense as a paper receipt, with Share (as a picture) and Edit. */
export default function ReceiptScreen() {
  const { id, eid } = useLocalSearchParams<{ id: string; eid: string }>();
  const q = useApi<ExpenseResponse>(`/api/v1/groups/${id}/expenses/${eid}`);
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`);
  if (!q.data || !g.data) return q.error || g.error ? <LoadError error={(q.error || g.error)!} onRetry={() => (q.reload(), g.reload())} title="Receipt" /> : <ReceiptSkeleton />;
  return <Body id={id} eid={eid} data={q.data} group={g.data} />;
}

function Body({ id, eid, data, group }: { id: string; eid: string; data: ExpenseResponse; group: GroupResponse }) {
  const t = useTheme();
  const shot = useRef<HostInstance>(null);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const r = data.receipt;
  const canEdit = data.canEdit !== false;

  return (
    <Page>
      <PageHeader title="Receipt" subtitle={group.group.name} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
          <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", paddingTop: 8 }}>
            <PrintedReceipt r={r} />
            {data.repeating && (
              <View style={{ marginBottom: 20, borderRadius: 16, backgroundColor: t.credit50, paddingHorizontal: 16, paddingVertical: 12 }}>
                <T size={14} color={t.credit900}>
                  🔁 This repeats. Changes here only affect this one.{" "}
                  <T size={14} weight="600" color={t.credit900} style={{ textDecorationLine: "underline" }} onPress={() => router.push(`/groups/${id}/recurring`)}>
                    Manage repeating bills
                  </T>
                </T>
              </View>
            )}
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label={sharing ? "Preparing…" : "Share"}
                  icon="share"
                  kind="secondary"
                  disabled={sharing}
                  onPress={async () => {
                    setSharing(true);
                    await sharePicture(shot, receiptText(r), r.description);
                    setSharing(false);
                  }}
                />
              </View>
              {canEdit && <View style={{ flex: 1 }}>
                <Button label={editing ? "Close" : "Edit"} icon="edit" kind={editing ? "primary" : "secondary"} onPress={() => setEditing(!editing)} />
              </View>}
            </View>
            <View style={{ marginTop: 12 }}>
              <Button label="Quote in chat" icon="chat" kind="secondary" onPress={() => router.push(`/groups/${id}/chat?quote=expense:${eid}`)} />
            </View>
            {editing && canEdit && <Edit id={id} eid={eid} />}
          </View>
        </Screen>
      </KeyboardAvoidingView>
      <ShareFrame ref={shot}>
        <Receipt r={r} />
      </ShareFrame>
    </Page>
  );
}

/** The edit form. It starts from an up-to-date copy, and later updates don't touch what's being typed. */
function Edit({ id, eid }: { id: string; eid: string }) {
  const q = useApi<ExpenseResponse>(`/api/v1/groups/${id}/expenses/${eid}`, { maxAge: FORM_MAX_AGE });
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  if (q.data?.initial?.office && g.data) return <OfficeEdit id={id} eid={eid} data={q.data} group={g.data} />;
  if (q.data?.initial && g.data) return <EditForm id={id} eid={eid} data={q.data} group={g.data} />;
  const error = q.error || g.error;
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle>Change this expense</SectionTitle>
      {error ? <FormError error={error} /> : <EditBones />}
    </View>
  );
}

function OfficeEdit({ id, eid, data, group }: { id: string; eid: string; data: ExpenseResponse; group: GroupResponse }) {
  const initial = data.initial!;
  const office = initial.office!;
  const people = officeTeam(group);
  const team = [...people, ...(initial.staff ?? []).filter((s) => !people.some((p) => p.id === s.id)).map((s) => ({ ...s, job: "", earns: false, percent: null }))];
  const approval = needsApproval(group.group, group.me.role);
  const f = useOfficeExpenseForm({
    groupId: id,
    currency: group.group.currency,
    people: team,
    meId: group.me.memberId,
    manages: canManage(group.me.role),
    approval,
    expenseId: eid,
    start: { ...initial, payerId: initial.payers[0]?.memberId ?? group.me.memberId, ...office },
    onDone: (go) => goTo(go, `/groups/${id}`),
  });
  return <EditFrame id={id} eid={eid} name={data.receipt.description} effect={office.percent || office.ownMoney ? "Staff pay is worked out again." : "It comes out of the ledger."} approval={approval} f={{ ...f, body: <>{f.body}<FormError error={f.error} style={{ marginTop: 12 }} /></> }} />;
}

function EditForm({ id, eid, data, group }: { id: string; eid: string; data: ExpenseResponse; group: GroupResponse }) {
  const meId = group.me.memberId;
  const approval = needsApproval(group.group, group.me.role);
  const people = group.members.filter((m) => m.active).sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const f = useExpenseForm({
    groupId: id,
    currency: group.group.currency,
    people,
    meId,
    groupKind: group.group.kind,
    expenseId: eid,
    initial: data.initial ?? undefined,
    approval,
    onDone: (go) => goTo(go, `/groups/${id}`),
  });

  return <EditFrame id={id} eid={eid} name={data.receipt.description} effect="This changes everyone's balances." approval={approval} f={f} />;
}

/** The form under a receipt, with Save and Delete. */
function EditFrame({ id, eid, name, effect, approval, f }: { id: string; eid: string; name: string; /** What deleting changes. */ effect: string; approval: boolean; f: { body: React.ReactNode; submit: () => void; label: string; busy: boolean; error?: string } }) {
  const act = useAct();
  const confirm = useConfirm();
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle>Change this expense</SectionTitle>
      {f.body}
      <View style={{ marginTop: 16, gap: 16, paddingBottom: 24 }}>
        <Button label={f.label} size="lg" shadow onPress={f.submit} disabled={f.busy} />
        <Button
          label={approval ? "Ask to delete" : "Delete expense"}
          kind="danger"
          onPress={() =>
            confirm({
              message: approval ? `Ask to delete "${name}"? An admin or manager will approve it.` : `Delete "${name}"? ${effect}`,
              confirmLabel: approval ? "Send request" : "Delete expense",
              run: async () => {
                const res = await act("deleteExpense", { args: [id, eid] });
                if (res.ok) goTo(res.go, `/groups/${id}`);
                return res;
              },
            })
          }
        />
      </View>
    </View>
  );
}
