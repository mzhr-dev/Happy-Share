import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import { EntryFields, type Entry } from "@/components/entry-fields";
import { todayISO } from "@/components/form";
import { LoanEntrySkeleton } from "@/components/skeletons";
import { Button, Card, FormError, LoadError, Page, PageHeader, Screen } from "@/components/ui";
import { useAct, useApi, type LoanResponse } from "@/lib/api";
import { success } from "@/lib/haptics";

/** Add an amount you gave or got. */
export default function AddEntry() {
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const q = useApi<LoanResponse>(`/api/v1/loans/${id}`);
  const act = useAct();
  const [entry, setEntry] = useState<Entry>({ type: type === "got" ? "got" : "gave", amount: "", date: todayISO(), note: "" });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <LoanEntrySkeleton />;
  const p = q.data.person;
  return (
    <Page>
      <PageHeader title="Add amount" subtitle={p.name} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
          <Card style={{ padding: 20, gap: 20 }}>
            <EntryFields value={entry} onChange={setEntry} currency={p.currency} name={p.name.split(" ")[0]} />
            <FormError error={error} />
            <Button
              label={busy ? "Saving…" : "Save"}
              disabled={busy}
              onPress={async () => {
                setError(undefined);
                setBusy(true);
                const r = await act("addLoanEntry", { args: [id], form: entry });
                setBusy(false);
                if (!r.ok) return setError(r.error);
                success();
                router.back();
              }}
            />
          </Card>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}
