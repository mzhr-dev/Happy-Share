import { useUser } from "@clerk/expo";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Field, Label } from "@/components/form";
import { Button, Card, FormError, GroupLabel, HAIR, Page, PageHeader, Screen, T } from "@/components/ui";
import { invalidateAll, request } from "@/lib/api";
import { clerkError } from "@/lib/clerk-error";
import { success, tap } from "@/lib/haptics";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** Name, photo and email, right in the app (the same Clerk account as the website). */
export default function Profile() {
  const { user, isLoaded } = useUser();
  if (!isLoaded || !user)
    return (
      <Page>
        <PageHeader title="Name, photo and email" />
        <ActivityIndicator style={{ marginTop: 48 }} />
      </Page>
    );
  return (
    <Page>
      <PageHeader title="Name, photo and email" />
      <Screen bottom={64}>
        <View style={{ gap: 24 }}>
          <PhotoCard />
          <NameCard />
          <Emails />
        </View>
      </Screen>
    </Page>
  );
}

type User = NonNullable<ReturnType<typeof useUser>["user"]>;

/** Tells the Paynest server about a new name or email, then refreshes every screen. */
function useSync() {
  const { getToken } = useSession();
  return async () => {
    await request("/api/v1/me?sync=1", await getToken()).catch(() => {});
    invalidateAll();
  };
}

function PhotoCard() {
  const t = useTheme();
  const user = useUser().user as User;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async () => {
    setError("");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
    if (r.canceled || !r.assets[0]?.base64) return;
    const a = r.assets[0];
    setBusy(true);
    try {
      await user.setProfileImage({ file: `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}` });
      await user.reload();
      success();
    } catch (e) {
      setError(clerkError(e, "Couldn't change your photo. Try again."));
    }
    setBusy(false);
  };
  const remove = async () => {
    setError("");
    setBusy(true);
    try {
      await user.setProfileImage({ file: null });
      await user.reload();
    } catch (e) {
      setError(clerkError(e, "Couldn't remove your photo. Try again."));
    }
    setBusy(false);
  };
  const initials = (user.fullName ?? user.primaryEmailAddress?.emailAddress ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <Card style={{ padding: 20, alignItems: "center", gap: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Change photo" onPress={pick} disabled={busy}>
        {user.hasImage ? (
          <Image source={user.imageUrl} style={{ width: 96, height: 96, borderRadius: 48, opacity: busy ? 0.5 : 1 }} />
        ) : (
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: t.credit100, alignItems: "center", justifyContent: "center" }}>
            <T size={34} weight="600" color={t.credit800}>
              {initials}
            </T>
          </View>
        )}
        {busy && <ActivityIndicator color={t.credit700} style={{ position: "absolute", top: 38, left: 38 }} />}
      </Pressable>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button label={user.hasImage ? "Change photo" : "Add a photo"} kind="secondary" full={false} onPress={pick} disabled={busy} />
        {user.hasImage && <Button label="Remove" kind="ghost" full={false} onPress={remove} disabled={busy} />}
      </View>
      <FormError error={error} />
    </Card>
  );
}

function NameCard() {
  const user = useUser().user as User;
  const sync = useSync();
  const [first, setFirst] = useState(user.firstName ?? "");
  const [last, setLast] = useState(user.lastName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const changed = first.trim() !== (user.firstName ?? "") || last.trim() !== (user.lastName ?? "");
  return (
    <View>
      <GroupLabel>Your name</GroupLabel>
      <Card style={{ padding: 16, gap: 14 }}>
        <View>
          <Label>First name</Label>
          <Field value={first} onChangeText={(v) => (setFirst(v), setSaved(false))} autoComplete="given-name" maxLength={60} />
        </View>
        <View>
          <Label>Last name</Label>
          <Field value={last} onChangeText={(v) => (setLast(v), setSaved(false))} autoComplete="family-name" maxLength={60} />
        </View>
        <FormError error={error} />
        <Button
          label={saved ? "Saved ✓" : busy ? "Saving…" : "Save name"}
          disabled={busy || !changed || !first.trim()}
          onPress={async () => {
            setError("");
            setBusy(true);
            try {
              await user.update({ firstName: first.trim(), lastName: last.trim() });
              await sync();
              success();
              setSaved(true);
            } catch (e) {
              setError(clerkError(e, "Couldn't save your name. Try again."));
            }
            setBusy(false);
          }}
        />
      </Card>
    </View>
  );
}

function Emails() {
  const t = useTheme();
  const user = useUser().user as User;
  const sync = useSync();
  const [adding, setAdding] = useState(false);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const run = async (key: string, fn: () => Promise<unknown>, fail: string) => {
    setError("");
    setBusy(key);
    try {
      await fn();
      await user.reload();
    } catch (e) {
      setError(clerkError(e, fail));
    }
    setBusy(null);
  };

  const sendCode = (id: string) =>
    run(
      "send",
      async () => {
        const e = user.emailAddresses.find((x) => x.id === id);
        await e?.prepareVerification({ strategy: "email_code" });
        setPendingId(id);
        setCode("");
      },
      "Couldn't send the code. Try again.",
    );

  return (
    <View>
      <GroupLabel>Email</GroupLabel>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {user.emailAddresses.map((e, i) => {
          const primary = e.id === user.primaryEmailAddressId;
          const verified = e.verification?.status === "verified";
          return (
            <View key={e.id} style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? HAIR : 0, borderTopColor: t.rule, gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <T size={15} weight="500" numberOfLines={1} style={{ flex: 1 }}>
                  {e.emailAddress}
                </T>
                {primary ? (
                  <Badge text="Main" tone="green" />
                ) : !verified ? (
                  <Badge text="Not verified" tone="amber" />
                ) : null}
              </View>
              {!primary && (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {verified ? (
                    <Button
                      label={busy === `p-${e.id}` ? "…" : "Make main"}
                      kind="secondary"
                      size="sm"
                      full={false}
                      disabled={!!busy}
                      onPress={() => run(`p-${e.id}`, async () => (await user.update({ primaryEmailAddressId: e.id }), await sync()), "Couldn't change your main email.")}
                    />
                  ) : (
                    <Button label="Verify" kind="secondary" size="sm" full={false} disabled={!!busy} onPress={() => sendCode(e.id)} />
                  )}
                  <Button label="Remove" kind="ghost" size="sm" full={false} disabled={!!busy} onPress={() => run(`r-${e.id}`, () => e.destroy(), "Couldn't remove this email.")} />
                </View>
              )}
              {pendingId === e.id && (
                <View style={{ gap: 10 }}>
                  <T size={13} color={t.slate500}>
                    We sent a 6-digit code to {e.emailAddress}.
                  </T>
                  <Field value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="Code" autoComplete="one-time-code" />
                  <Button
                    label={busy === "verify" ? "Checking…" : "Verify email"}
                    disabled={!!busy || code.length < 6}
                    onPress={() =>
                      run(
                        "verify",
                        async () => {
                          await e.attemptVerification({ code });
                          setPendingId(null);
                          success();
                        },
                        "That code didn't work. Check it and try again.",
                      )
                    }
                  />
                </View>
              )}
            </View>
          );
        })}
      </Card>

      {adding ? (
        <Card style={{ marginTop: 12, padding: 16, gap: 12 }}>
          <View>
            <Label>New email address</Label>
            <Field value={address} onChangeText={setAddress} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button label="Cancel" kind="secondary" style={{ flex: 1 }} onPress={() => (setAdding(false), setAddress(""))} />
            <Button
              label={busy === "add" ? "Sending…" : "Send code"}
              style={{ flex: 2 }}
              disabled={!!busy || !/^\S+@\S+\.\S+$/.test(address.trim())}
              onPress={() =>
                run(
                  "add",
                  async () => {
                    const e = await user.createEmailAddress({ email: address.trim() });
                    await e.prepareVerification({ strategy: "email_code" });
                    setPendingId(e.id);
                    setCode("");
                    setAdding(false);
                    setAddress("");
                  },
                  "Couldn't add this email. Try again.",
                )
              }
            />
          </View>
        </Card>
      ) : (
        <Button label="Add another email" kind="secondary" style={{ marginTop: 12 }} onPress={() => (tap(), setAdding(true))} />
      )}
      <FormError error={error} style={{ marginTop: 12 }} />
    </View>
  );
}

function Badge({ text, tone }: { text: string; tone: "green" | "amber" }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: tone === "green" ? t.credit50 : t.amber50 }}>
      <T size={12} weight="600" color={tone === "green" ? t.credit800 : t.amber900}>
        {text}
      </T>
    </View>
  );
}
