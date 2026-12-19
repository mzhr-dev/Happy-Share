import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { CurrencyDisclosure } from "@/components/currency";
import { EntryFields, type Entry } from "@/components/entry-fields";
import { Field, Label, todayISO } from "@/components/form";
import { Button, Card, FormError, Page, PageHeader, Screen } from "@/components/ui";
import { useAct } from "@/lib/api";
import { success } from "@/lib/haptics";
import { phoneCurrency } from "@/lib/locale";
import { goTo } from "@/lib/nav";

/** Add a loan person, with an optional first amount. */
export default function NewLoanPerson() {
  const act = useAct();
  const [name, setName] = useState("");
  const [entry, setEntry] = useState<Entry>({ type: "gave", amount: "", date: todayISO(), note: "" });
  const [currency, setCurrency] = useState(phoneCurrency());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <PageHeader title="Add person" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
          <Card style={{ padding: 20, gap: 20 }}>
            <View>
              <Label>Their name</Label>
              <Field value={name} onChangeText={setName} maxLength={60} placeholder="e.g. Sara" autoFocus />
            </View>
            <EntryFields value={entry} onChange={setEntry} currency={currency} name={name} optional />
            <CurrencyDisclosure value={currency} onChange={setCurrency} />
            <FormError error={error} />
            <Button
              label={busy ? "Saving…" : "Save"}
              disabled={busy}
              onPress={async () => {
                setError(undefined);
                setBusy(true);
                const r = await act("addLoanPerson", { form: { name, currency, ...entry } });
                setBusy(false);
                if (!r.ok) return setError(r.error);
                success();
                goTo(r.go, "/loans");
              }}
            />
          </Card>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}
