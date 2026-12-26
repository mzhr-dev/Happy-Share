import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { JoinSkeleton } from "@/components/skeletons";
import { Avatar, Button, Card, FormError, LoadError, Logo, T } from "@/components/ui";
import { useAct, useApi, type JoinResponse } from "@/lib/api";
import { goTo, keepInvite } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** Opening an invite link (https://…/join/CODE or paynest://join/CODE): pick your name and join. */
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, signedIn } = useSession();
  const q = useApi<JoinResponse>(signedIn ? `/api/v1/join/${code}` : null);
  const signedOut = ready && !signedIn;
  useEffect(() => {
    if (signedOut) keepInvite(code);
  }, [signedOut, code]);
  if (signedOut) return <Redirect href="/" />;
  if (!q.data && q.error) return <LoadError error={q.error} onRetry={q.reload} />;
  if (!q.data) return <JoinSkeleton />;
  const d = q.data;
  if (d.found && d.member) return <Redirect href={`/groups/${d.groupId}`} />;
  return (
    <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
      <Pressable onPress={() => router.replace("/home")}>
        <Logo />
      </Pressable>
      <View style={{ flex: 1, justifyContent: "center", width: "100%", maxWidth: 448, alignSelf: "center" }}>
        {!d.found ? (
          <Card style={{ padding: 24, alignItems: "center" }}>
            <T size={36} lh={1.2} style={{ marginBottom: 8 }}>
              🔗
            </T>
            <T size={18} weight="700" center>
              This invite link doesn&apos;t work
            </T>
            <T size={14} color={t.slate600} center style={{ marginTop: 4 }}>
              It may have been reset. Ask a group member for a new link.
            </T>
          </Card>
        ) : (
          <>
            <T size={14} color={t.slate500}>
              You&apos;ve been invited to
            </T>
            <T size={24} weight="700" style={{ marginBottom: 4 }}>
              {d.name}
            </T>
            <T size={14} color={t.slate600} style={{ marginBottom: 24 }}>
              {d.names.join(", ")}
            </T>
            <JoinForm code={code} userName={d.userName} unclaimed={d.unclaimed} />
          </>
        )}
      </View>
    </View>
  );
}

function JoinForm({ code, userName, unclaimed }: { code: string; userName: string; unclaimed: { id: string; name: string }[] }) {
  const t = useTheme();
  const act = useAct();
  const match = unclaimed.find((m) => m.name.trim().toLowerCase() === userName.trim().toLowerCase());
  const [claim, setClaim] = useState(match?.id ?? "");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const Choice = ({ on, onPress, left, label }: { on: boolean; onPress: () => void; left: React.ReactNode; label: string }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? t.credit600 : t.slate200, backgroundColor: on ? t.credit50 : pressed ? t.slate50 : t.sheet, paddingHorizontal: on ? 11 : 12, paddingVertical: on ? 9 : 10 })}
    >
      {left}
      <T size={16} style={{ flex: 1 }}>
        {label}
      </T>
      {on && <T color={t.credit700}>✓</T>}
    </Pressable>
  );
  return (
    <Card style={{ padding: 20, gap: 16 }}>
      {unclaimed.length > 0 && (
        <View>
          <T size={15} weight="600" style={{ marginBottom: 4 }}>
            Are you already in this list?
          </T>
          <T size={12} color={t.slate500} style={{ marginBottom: 8 }}>
            Pick your name so the expenses already added for you become yours.
          </T>
          <View style={{ gap: 8 }}>
            {unclaimed.map((m) => (
              <Choice key={m.id} on={claim === m.id} onPress={() => setClaim(m.id)} left={<Avatar name={m.name} id={m.id} size="sm" />} label={`I am ${m.name}`} />
            ))}
            <Choice
              on={claim === ""}
              onPress={() => setClaim("")}
              left={
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
                  <T size={14}>+</T>
                </View>
              }
              label={`I'm new, join as ${userName}`}
            />
          </View>
        </View>
      )}
      <FormError error={error} />
      <Button
        label={busy ? "Joining…" : "Join group"}
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setBusy(true);
          const r = await act("joinGroup", { args: [code], form: { claim } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          goTo(r.go, "/groups");
        }}
      />
    </Card>
  );
}
