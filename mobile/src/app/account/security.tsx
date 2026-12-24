import { useClerk, useUser } from "@clerk/expo";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Field, Label } from "@/components/form";
import { Button, Card, FormError, GroupLabel, HAIR, Page, PageHeader, RowIcon, Screen, T } from "@/components/ui";
import { clerkError } from "@/lib/clerk-error";
import { success } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

const MIN = 8;

/** Password and signed-in devices, right in the app. */
export default function Security() {
  const { user, isLoaded } = useUser();
  return (
    <Page>
      <PageHeader title="Password and devices" />
      {!isLoaded || !user ? (
        <ActivityIndicator style={{ marginTop: 48 }} />
      ) : (
        <Screen bottom={64}>
          <View style={{ gap: 24 }}>
            <PasswordCard />
            <Devices />
          </View>
        </Screen>
      )}
    </Page>
  );
}

type User = NonNullable<ReturnType<typeof useUser>["user"]>;

function PasswordCard() {
  const t = useTheme();
  const user = useUser().user as User;
  const has = user.passwordEnabled;
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const short = next.length > 0 && next.length < MIN;
  const mismatch = again.length > 0 && again !== next;
  return (
    <View>
      <GroupLabel>Password</GroupLabel>
      <Card style={{ padding: 16, gap: 14 }}>
        <T size={14} color={t.slate500} lh={1.45}>
          {has ? "Change the password you use to sign in with your email." : "You sign in with Google. Add a password if you also want to sign in with your email and a password."}
        </T>
        {has && (
          <View>
            <Label>Current password</Label>
            <Field value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
          </View>
        )}
        <View>
          <Label hint={`At least ${MIN} characters`}>New password</Label>
          <Field value={next} onChangeText={(v) => (setNext(v), setDone(""))} secureTextEntry autoComplete="new-password" />
        </View>
        <View>
          <Label>Type it again</Label>
          <Field value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
        </View>
        <FormError error={error || (short ? `Use at least ${MIN} characters.` : mismatch ? "The two passwords don't match." : "")} />
        {done ? (
          <T size={14} weight="600" color={t.credit700}>
            {done}
          </T>
        ) : null}
        <Button
          label={busy ? "Saving…" : has ? "Change password" : "Add password"}
          disabled={busy || next.length < MIN || next !== again || (has && !current)}
          onPress={async () => {
            setError("");
            setBusy(true);
            try {
              await user.updatePassword({ newPassword: next, ...(has ? { currentPassword: current } : {}), signOutOfOtherSessions: false });
              await user.reload();
              success();
              setCurrent("");
              setNext("");
              setAgain("");
              setDone(has ? "Password changed ✓" : "Password added ✓");
            } catch (e) {
              setError(clerkError(e, "Couldn't save the password. Try again."));
            }
            setBusy(false);
          }}
        />
      </Card>
    </View>
  );
}

type SessionRow = Awaited<ReturnType<User["getSessions"]>>[number];

function Devices() {
  const t = useTheme();
  const user = useUser().user as User;
  const { session } = useClerk();
  const [list, setList] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const all = await user.getSessions();
      setList([...all].sort((a, b) => Number(b.id === session?.id) - Number(a.id === session?.id) || +new Date(b.lastActiveAt) - +new Date(a.lastActiveAt)));
    } catch (e) {
      setError(clerkError(e, "Couldn't load your devices. Pull down to try again."));
    }
  }, [user, session?.id]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <View>
      <GroupLabel>Where you're signed in</GroupLabel>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {!list ? (
          <ActivityIndicator style={{ marginVertical: 24 }} />
        ) : (
          list.map((s, i) => {
            const a = s.latestActivity;
            const here = s.id === session?.id;
            const app = !a?.browserName || /okhttp|expo|react/i.test(a.browserName);
            const what = app ? "Paynest app" : `${a?.browserName ?? "Browser"}${a?.isMobile ? " on a phone" : " on a computer"}`;
            const where = [a?.city, a?.country].filter(Boolean).join(", ");
            return (
              <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? HAIR : 0, borderTopColor: t.rule }}>
                <RowIcon name={app || a?.isMobile ? "lock" : "shield"} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={15} weight="500" numberOfLines={1}>
                    {what}
                  </T>
                  <T size={13} color={t.slate500} numberOfLines={1}>
                    {here ? "This device" : `Last used ${ago(s.lastActiveAt)}`}
                    {where ? ` · ${where}` : ""}
                  </T>
                </View>
                {!here && (
                  <Button
                    label={busy === s.id ? "…" : "Sign out"}
                    kind="secondary"
                    size="sm"
                    full={false}
                    disabled={!!busy}
                    onPress={async () => {
                      setBusy(s.id);
                      setError("");
                      try {
                        await s.revoke();
                        await load();
                      } catch (e) {
                        setError(clerkError(e, "Couldn't sign that device out."));
                      }
                      setBusy(null);
                    }}
                  />
                )}
              </View>
            );
          })
        )}
      </Card>
      <FormError error={error} style={{ marginTop: 12 }} />
    </View>
  );
}

function ago(d: Date) {
  const min = Math.round((Date.now() - +new Date(d)) / 60000);
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
