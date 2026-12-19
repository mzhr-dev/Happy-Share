import { Redirect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Receipt } from "@/components/paper";
import { Button, FormError, Logo, T } from "@/components/ui";
import { SITE_URL } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

// What a real expense looks like in Paynest: one shop receipt, split three ways.
const SAMPLE = {
  groupName: "Flat 4B",
  number: "A7F3Q2",
  icon: "🛒",
  description: "Groceries",
  category: "Food & groceries",
  date: "2026-12-02T12:00:00Z",
  amount: 9000,
  currency: "USD",
  payers: [{ name: "Sam", amount: 9000 }],
  shares: [
    { name: "Sam", amount: 3000 },
    { name: "Maya", amount: 3000 },
    { name: "Leo", amount: 3000 },
  ],
  splitLabel: "Split equally between 3",
  footnote: "Maya and Leo owe Sam $30 each",
};

/** The welcome screen (the website's home page), with sign-in through Clerk. */
export default function Welcome() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, signedIn, signIn } = useSession();
  const [busy, setBusy] = useState<"sign-in" | "sign-up" | null>(null);
  const [error, setError] = useState("");
  if (ready && signedIn) return <Redirect href="/home" />;

  const go = async (mode: "sign-in" | "sign-up") => {
    setBusy(mode);
    setError("");
    try {
      await signIn(mode);
    } catch {
      setError("Couldn't open sign-in. Check your internet and try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.sheet }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 20 }}>
        <Logo size={20} />
        <Pressable onPress={() => go("sign-in")} style={({ pressed }) => ({ borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: pressed ? t.slate100 : "transparent" })}>
          <T size={15} weight="600">
            Log in
          </T>
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 32 }}>
        <T size={46} weight="600" lh={1.02} ls={-0.035}>
          {"Shared costs,\nsettled simply."}
        </T>
        <T size={19} color={t.slate600} lh={1.625} style={{ marginTop: 24, maxWidth: 380 }}>
          Add what each person spends. Paynest splits it, keeps every receipt, and tells everyone who pays whom.
        </T>
        <View style={{ marginTop: 36, gap: 12 }}>
          <Button label="Start for free" size="lg" onPress={() => go("sign-up")} busy={busy === "sign-up"} disabled={!ready || !!busy} />
          <Button label="I have an account" kind="secondary" size="lg" onPress={() => go("sign-in")} busy={busy === "sign-in"} disabled={!ready || !!busy} />
        </View>
        <FormError error={error} style={{ marginTop: 12 }} />
        <View style={{ marginTop: 48, flexDirection: "row", gap: 16 }}>
          {[
            ["Flatmates", "Rent, bills, groceries"],
            ["Trips", "Fuel, hotels, food"],
            ["Small shops", "Stock and supplies"],
          ].map(([a, b]) => (
            <View key={a} style={{ flex: 1 }}>
              <T size={15} weight="600">
                {a}
              </T>
              <T size={15} color={t.slate600}>
                {b}
              </T>
            </View>
          ))}
        </View>
      </View>

      <View style={{ marginTop: 56, marginHorizontal: 20, borderRadius: 32, backgroundColor: t.slate100, padding: 20 }}>
        <Receipt r={SAMPLE} />
      </View>

      <View style={{ flexDirection: "row", gap: 20, paddingHorizontal: 20, marginTop: 32 }}>
        <Pressable onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`)}>
          <T size={14} color={t.slate500}>
            Privacy policy
          </T>
        </Pressable>
        <Pressable onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/delete-account`)}>
          <T size={14} color={t.slate500}>
            Delete your account
          </T>
        </Pressable>
      </View>
    </ScrollView>
  );
}
