import { Redirect } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ErrorNote, Loading, Logo, PrimaryButton, SecondaryButton } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** Welcome screen, or straight to your groups when you're signed in. */
export default function Welcome() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, signedIn, signIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!ready) return <Loading />;
  if (signedIn) return <Redirect href="/groups" />;

  const go = async (mode: "sign-in" | "sign-up") => {
    setBusy(true);
    setError("");
    try {
      await signIn(mode);
    } catch {
      setError("Couldn't open sign in. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
      <Logo size={26} />
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ fontSize: 38, lineHeight: 44, fontWeight: "700", color: t.ink, letterSpacing: -1 }}>Shared costs, without the awkward maths.</Text>
        <Text style={{ marginTop: 14, fontSize: 17, lineHeight: 25, color: t.soft }}>
          Split bills with your flat, trips and teams. Paynest keeps track of who paid and who owes.
        </Text>
      </View>
      {error ? <ErrorNote text={error} /> : null}
      <View style={{ gap: 12 }}>
        <PrimaryButton label="Create an account" onPress={() => go("sign-up")} busy={busy} />
        <SecondaryButton label="I already have an account" onPress={() => go("sign-in")} />
      </View>
    </View>
  );
}
