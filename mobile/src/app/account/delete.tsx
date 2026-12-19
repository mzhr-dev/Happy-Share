import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Field, Label } from "@/components/form";
import { Button, Card, FormError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useAct, useApi, type MeResponse } from "@/lib/api";
import { setLockEnabled } from "@/lib/lock";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** Delete account: what happens, then type DELETE. */
export default function DeleteAccount() {
  const t = useTheme();
  const act = useAct();
  const { signOut } = useSession();
  const me = useApi<MeResponse>("/api/v1/me");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <PageHeader title="Delete account" subtitle={me.data?.user.email} />
      <Screen bottom={64}>
        <View style={{ gap: 20 }}>
          <Card pad={20}>
            <T size={18} weight="600">
              What happens
            </T>
            <View style={{ marginTop: 12, gap: 8 }}>
              {[
                "Your login, name and email are deleted for good.",
                "Groups that only you joined are deleted with all their expenses.",
                "Your loans are deleted.",
                "In groups shared with others, past expenses stay so their balances remain correct. Your name stays on them, no longer linked to you.",
              ].map((line) => (
                <View key={line} style={{ flexDirection: "row", gap: 10 }}>
                  <T size={15} color={t.slate600}>
                    •
                  </T>
                  <T size={15} color={t.slate600} style={{ flex: 1 }}>
                    {line}
                  </T>
                </View>
              ))}
            </View>
          </Card>
          <Card style={{ padding: 20, gap: 12, borderColor: t.debit200 }}>
            <View>
              <Label>Type DELETE to confirm</Label>
              <Field value={typed} onChangeText={setTyped} autoComplete="off" autoCapitalize="characters" autoCorrect={false} />
            </View>
            <FormError error={error} />
            <Button
              label={busy ? "Deleting…" : "Delete my account"}
              kind="danger"
              disabled={busy}
              onPress={async () => {
                setError(undefined);
                setBusy(true);
                const r = await act("deleteAccount", { form: { confirm: typed } });
                setBusy(false);
                if (!r.ok) return setError(r.error);
                await setLockEnabled(false);
                await signOut();
                router.replace("/");
              }}
            />
          </Card>
        </View>
      </Screen>
    </Page>
  );
}
