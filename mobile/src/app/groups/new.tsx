import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { CurrencyDisclosure } from "@/components/currency";
import { Field, Hint, Label } from "@/components/form";
import { IconPicker } from "@/components/icon-picker";
import { Button, Card, FormError, Page, PageHeader, Screen } from "@/components/ui";
import { useAct } from "@/lib/api";
import { success } from "@/lib/haptics";
import { phoneCurrency } from "@/lib/locale";
import { goTo } from "@/lib/nav";

/** New group (the website's /groups/new). */
export default function NewGroup() {
  const act = useAct();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [others, setOthers] = useState("");
  const [currency, setCurrency] = useState(phoneCurrency());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <PageHeader title="New group" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
          <Card style={{ padding: 20, gap: 20 }}>
            <View>
              <Label>Name the group</Label>
              <Field value={name} onChangeText={setName} maxLength={60} placeholder="e.g. Flat 4B, Lisbon Trip, Studio Team" autoFocus />
            </View>
            <View>
              <Label hint="(optional)">Pick an icon</Label>
              <IconPicker value={icon} onChange={setIcon} letter={name || "A"} />
            </View>
            <View>
              <Label hint="(optional)">Who else is in it?</Label>
              <Field value={others} onChangeText={setOthers} multiline placeholder={"One name per line, e.g.\nMaya\nLeo"} style={{ minHeight: 112 }} />
              <Hint>They don&apos;t need the app. You can also send them an invite link later.</Hint>
            </View>
            <CurrencyDisclosure value={currency} onChange={setCurrency} />
            <FormError error={error} />
            <Button
              label={busy ? "Creating…" : "Create group"}
              disabled={busy}
              onPress={async () => {
                setError(undefined);
                setBusy(true);
                const r = await act("createGroup", { form: { name, icon, others, currency } });
                setBusy(false);
                if (!r.ok) return setError(r.error);
                success();
                const target = r.go ?? "/groups";
                // Swap this form for the new group, so Back goes home.
                goTo(target, "/groups");
              }}
            />
          </Card>
        </Screen>
      </KeyboardAvoidingView>
    </Page>
  );
}
