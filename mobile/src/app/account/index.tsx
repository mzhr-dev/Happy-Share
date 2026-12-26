import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Segmented, Toggle } from "@/components/form";
import { ProfilePhoto } from "@/components/photo";
import { AccountNameBones, PhotoBone } from "@/components/skeletons";
import { Button, Card, Chevron, FormError, GroupLabel, HAIR, ListCard, Page, PageHeader, Row, RowIcon, Screen, T } from "@/components/ui";
import type { IconName } from "@/components/icons";
import { SITE_URL, invalidateAll, useAct, useApi, type MeResponse } from "@/lib/api";
import { success } from "@/lib/haptics";
import { phoneCurrency } from "@/lib/locale";
import { canUseLock, lockEnabled, setLockEnabled } from "@/lib/lock";
import { goTo } from "@/lib/nav";
import { pushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push";
import { useSession } from "@/lib/session";
import { useTheme, useThemeChoice, type ThemeChoice } from "@/lib/theme";
import * as LocalAuthentication from "expo-local-authentication";

const openSite = (path: string) => WebBrowser.openBrowserAsync(`${SITE_URL}${path}`).then(() => invalidateAll());

function LinkRow({ icon, title, hint, onPress, danger }: { icon: IconName; title: string; hint?: string; onPress: () => void; danger?: boolean }) {
  const t = useTheme();
  return (
    <Row onPress={onPress}>
      <RowIcon name={icon} danger={danger} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={15} weight="500" color={danger ? t.debit700 : t.ink}>
          {title}
        </T>
        {hint ? (
          <T size={13} color={t.slate500} lh={1.35}>
            {hint}
          </T>
        ) : null}
      </View>
      <Chevron />
    </Row>
  );
}

function ControlRow({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
      <RowIcon name={icon} />
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

function PushSetting() {
  const t = useTheme();
  const { getToken } = useSession();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    pushState().then(setState);
  }, []);
  if (state === "unavailable")
    return (
      <View>
        <T size={15} weight="500">
          Notifications
        </T>
        <T size={13} color={t.slate500} lh={1.35}>
          New expenses, payments and approvals show under the bell on the home screen.
        </T>
      </View>
    );
  return (
    <View>
      <Toggle
        value={state === "on"}
        disabled={state === null || busy}
        label="Alerts on this phone"
        hint="New expenses, payments and approvals in your groups. They also show under the bell."
        onChange={async (next) => {
          setMsg("");
          setError("");
          setBusy(true);
          if (next) {
            const r = await turnOnPush(getToken);
            if (r.error) setError(r.error);
            else {
              success();
              setMsg("Alerts are on ✓");
            }
          } else {
            await turnOffPush(getToken);
            setMsg("Alerts are off");
          }
          setState(await pushState());
          setBusy(false);
        }}
      />
      {msg ? (
        <T size={14} weight="500" color={t.credit800} style={{ marginTop: 8 }}>
          {msg}
        </T>
      ) : null}
      <FormError error={error} style={{ marginTop: 8 }} />
    </View>
  );
}

function LockSetting() {
  const t = useTheme();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    lockEnabled().then(setOn);
    canUseLock().then(setSupported);
  }, []);
  if (supported === null)
    return (
      <T size={14} color={t.slate500}>
        Checking this device…
      </T>
    );
  if (!supported && !on)
    return (
      <T size={14} color={t.slate600}>
        This device doesn&apos;t offer fingerprint or face unlock here.
      </T>
    );
  return (
    <View>
      <Toggle
        value={on}
        label="Lock with fingerprint"
        hint="Ask for your fingerprint or face when Paynest opens, and after a minute away. Only on this device."
        onChange={async (next) => {
          setMsg("");
          if (next) {
            const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Turn on the lock" }).catch(() => ({ success: false }));
            if (!r.success) return setMsg("The lock wasn't turned on.");
            await setLockEnabled(true);
            setOn(true);
            success();
            setMsg("Lock is on ✓");
          } else {
            await setLockEnabled(false);
            setOn(false);
            setMsg("Lock is off");
          }
        }}
      />
      {msg ? (
        <T size={14} weight="500" color={t.credit800} style={{ marginTop: 8 }}>
          {msg}
        </T>
      ) : null}
    </View>
  );
}

/** Your account (the website's account page). */
export default function Account() {
  const t = useTheme();
  const act = useAct();
  const { signOut, getToken } = useSession();
  const { choice, setChoice } = useThemeChoice();
  const me = useApi<MeResponse>("/api/v1/me?sync=1");
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const name = me.data?.user.name ?? "";

  return (
    <Page>
      <PageHeader title="Your account" />
      <Screen refreshing={me.refreshing} onRefresh={me.refresh} bottom={64}>
        <View style={{ gap: 24 }}>
          <Card onPress={() => router.push("/account/profile")} style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 20 }}>
            {me.data || me.error ? <ProfilePhoto name={name} size={60} /> : <PhotoBone size={60} />}
            <View style={{ flex: 1, minWidth: 0 }}>
              {me.data || me.error ? (
                <>
                  <T size={20} weight="600" numberOfLines={1}>
                    {name || " "}
                  </T>
                  <T size={14} color={t.slate500} numberOfLines={1}>
                    {me.data?.user.email ?? " "}
                  </T>
                </>
              ) : (
                <AccountNameBones />
              )}
            </View>
            <View style={{ borderRadius: 999, borderWidth: HAIR, borderColor: t.rule, paddingHorizontal: 12, paddingVertical: 6 }}>
              <T size={14} weight="600">
                Edit
              </T>
            </View>
          </Card>

          <View>
            <GroupLabel>Sign-in</GroupLabel>
            <ListCard>
              <LinkRow icon="person" title="Name, photo and email" hint="How you appear to people in your groups" onPress={() => router.push("/account/profile")} />
              <LinkRow icon="key" title="Password and devices" hint="Change your password, see where you're signed in" onPress={() => router.push("/account/security")} />
            </ListCard>
          </View>

          <View>
            <GroupLabel>This phone</GroupLabel>
            <ListCard>
              <ControlRow icon="sun">
                <T size={15} weight="500" style={{ marginBottom: 8 }}>
                  Appearance
                </T>
                <Segmented<ThemeChoice>
                  size="sm"
                  value={choice}
                  onChange={setChoice}
                  options={[
                    { value: "system", label: "Auto" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ]}
                />
              </ControlRow>
              <ControlRow icon="bell">
                <PushSetting />
              </ControlRow>
              <ControlRow icon="finger">
                <LockSetting />
              </ControlRow>
            </ListCard>
          </View>

          <View>
            <GroupLabel>Try Paynest</GroupLabel>
            <ListCard>
              <ControlRow icon="spark">
                <T size={15} weight="500">
                  Sample groups
                </T>
                <T size={13} color={t.slate500} lh={1.35} style={{ marginBottom: 12 }}>
                  Two groups with made-up people and expenses to explore. Delete them any time from each group&apos;s settings.
                </T>
                <Button
                  label={sampleBusy ? "Adding sample groups…" : "Add sample groups"}
                  kind="secondary"
                  disabled={sampleBusy}
                  onPress={async () => {
                    setSampleBusy(true);
                    setSampleError("");
                    const r = await act("addSampleGroups", { form: { currency: phoneCurrency() } });
                    setSampleBusy(false);
                    if (!r.ok) return setSampleError(r.error ?? "");
                    goTo(r.go, "/groups");
                  }}
                />
                <FormError error={sampleError} style={{ marginTop: 12 }} />
              </ControlRow>
            </ListCard>
          </View>

          <View>
            <GroupLabel>Privacy</GroupLabel>
            <ListCard>
              <LinkRow icon="shield" title="Privacy policy" hint="What Paynest keeps and why" onPress={() => openSite("/privacy")} />
              <LinkRow icon="trash" title="Delete account" hint="Remove your login and your data" danger onPress={() => router.push("/account/delete")} />
            </ListCard>
          </View>

          <Button
            label={leaving ? "Signing out…" : "Sign out"}
            kind="secondary"
            disabled={leaving}
            onPress={async () => {
              setLeaving(true);
              await setLockEnabled(false);
              await turnOffPush(getToken, false);
              await signOut();
              router.replace("/");
            }}
          />
          <Pressable onPress={() => openSite("/")} style={{ alignSelf: "center", padding: 8 }}>
            <T size={12} color={t.slate400}>
              Paynest for Android
            </T>
          </Pressable>
        </View>
      </Screen>
    </Page>
  );
}
