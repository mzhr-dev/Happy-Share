import * as LocalAuthentication from "expo-local-authentication";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, View } from "react-native";
import { Button, Logo, T } from "@/components/ui";
import { useSession } from "./session";
import { getPref, setPref } from "./store";
import { useTheme } from "./theme";
import Svg, { Path } from "react-native-svg";

const KEY = "lock";
const RELOCK_AFTER_MS = 60_000;

export async function lockEnabled() {
  return (await getPref(KEY)) === "1";
}
export async function setLockEnabled(on: boolean) {
  await setPref(KEY, on ? "1" : null);
}
export async function canUseLock() {
  if (Platform.OS === "web") return false;
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

/** Asks for the fingerprint or face when the app opens or comes back after a minute away. */
export function AppLock() {
  const t = useTheme();
  const { signedIn, signOut } = useSession();
  const [locked, setLocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const hiddenAt = useRef(0);

  const unlock = useCallback(async () => {
    setBusy(true);
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock Paynest" }).catch(() => ({ success: false }));
    setBusy(false);
    if (r.success) {
      setLocked(false);
      setFailed(false);
    } else setFailed(true);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    lockEnabled().then((on) => {
      if (on) setLocked(true);
      setChecked(true);
    });
    const sub = AppState.addEventListener("change", async (s) => {
      if (s === "background") hiddenAt.current = Date.now();
      if (s === "active" && hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_AFTER_MS && (await lockEnabled())) setLocked(true);
    });
    return () => sub.remove();
  }, [signedIn]);

  useEffect(() => {
    if (locked) void unlock();
  }, [locked, unlock]);

  if (!signedIn) return null;
  // Saved screens can be there at once: keep them covered until we know whether the lock is on.
  if (!checked) return <View style={{ position: "absolute", inset: 0, zIndex: 100, backgroundColor: t.paper }} />;
  if (!locked) return null;
  return (
    <View style={{ position: "absolute", inset: 0, zIndex: 100, backgroundColor: t.paper, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
      <Logo size={20} />
      <View style={{ marginTop: 40, width: 80, height: 80, borderRadius: 40, backgroundColor: t.credit50, alignItems: "center", justifyContent: "center" }}>
        <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={t.credit700} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 11v3a8 8 0 0 1-1 4M8.5 13.5c0 2-.4 3.6-1.2 5M15.5 13c0 1.3-.1 2.6-.4 3.8M12 7a4 4 0 0 1 4 4M8 11a4 4 0 0 1 1.2-2.8M5 15.5c.6-1.4 1-2.9 1-4.5a6 6 0 0 1 9-5.2M18.3 9c.5.9.7 1.9.7 3 0 .7 0 1.3-.1 2" />
        </Svg>
      </View>
      <T size={22} weight="600" style={{ marginTop: 20 }}>
        Paynest is locked
      </T>
      <T size={15} color={t.slate600} center style={{ marginTop: 4, maxWidth: 320 }}>
        {failed ? "That didn't work. Try again." : "Use your fingerprint or face to open it."}
      </T>
      <View style={{ marginTop: 32, width: "100%", maxWidth: 320 }}>
        <Button label={busy ? "Waiting…" : "Unlock"} onPress={unlock} disabled={busy} />
      </View>
      <Pressable
        style={{ marginTop: 16, paddingVertical: 8 }}
        onPress={async () => {
          await setLockEnabled(false);
          setLocked(false);
          await signOut();
        }}
      >
        <T size={14} weight="600" color={t.slate500} style={{ textDecorationLine: "underline" }}>
          Sign out and use your password
        </T>
      </Pressable>
    </View>
  );
}
