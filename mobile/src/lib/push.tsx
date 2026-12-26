import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { refreshOpenScreens, request } from "./api";
import { appPath } from "./nav";
import { useSession } from "./session";
import { getPref, setPref } from "./store";

/**
 * Phone alerts through Firebase. The phone's token is sent to Paynest's
 * server, which sends an alert whenever something lands under the bell.
 * The person can turn alerts off on the account screen ("push" = "off").
 */
const native = Platform.OS === "android" || Platform.OS === "ios";

// Alerts that arrive while Paynest is open still show as a banner.
if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  });
}

async function channel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Group activity",
    description: "New expenses, payments, approvals and changes in your groups",
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: "#14a800",
  });
}

export type PushState = "on" | "off" | "blocked" | "unavailable";

/** Whether alerts are on for this phone right now. */
export async function pushState(): Promise<PushState> {
  if (!native) return "unavailable";
  if ((await getPref("push")) === "off") return "off";
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "on";
  return p.canAskAgain ? "off" : "blocked";
}

async function phoneToken(): Promise<string> {
  await channel();
  const t = await Notifications.getDevicePushTokenAsync();
  return String(t.data);
}

/**
 * Asks for permission if needed and signs this phone up. Answers an error in
 * words when it can't.
 */
export async function turnOnPush(getToken: () => Promise<string | null>): Promise<{ error?: string }> {
  if (!native) return { error: "Alerts work in the phone app." };
  try {
    let p = await Notifications.getPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return { error: "Alerts are blocked. Open Settings → Apps → Paynest → Notifications and allow them, then try again." };
    const token = await phoneToken();
    const { res, body } = await request("/api/v1/devices", await getToken(), { method: "POST", body: JSON.stringify({ token, platform: Platform.OS }) });
    if (!res.ok) return { error: (body as { error?: string }).error ?? "Couldn't turn on alerts. Try again." };
    await setPref("push", "on");
    return {};
  } catch (e) {
    return { error: `Couldn't turn on alerts (${e instanceof Error ? e.message : String(e)}).` };
  }
}

/** Stops alerts to this phone (switch off, or signing out). */
export async function turnOffPush(getToken: () => Promise<string | null>, remember = true) {
  if (!native) return;
  try {
    const token = await phoneToken();
    await request("/api/v1/devices", await getToken(), { method: "DELETE", body: JSON.stringify({ token }) });
  } catch {
    // Not signed up, or offline: nothing more to do.
  }
  if (remember) await setPref("push", "off");
}

function openAlert(response: Notifications.NotificationResponse | null) {
  const data = response?.notification.request.content.data as { url?: string } | undefined;
  const path = appPath(data?.url);
  if (path) router.push(path as never);
}

/**
 * Lives on the home screen once someone is signed in: signs the phone up
 * (asking the first time), keeps the token current, and opens the right
 * screen when an alert is tapped.
 */
export function PushKeeper() {
  const { signedIn, getToken } = useSession();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!native || !signedIn) return;
    let stop = false;
    (async () => {
      if ((await getPref("push")) === "off") return;
      if (!stop) await turnOnPush(getToken);
    })();
    // Firebase can replace the token now and then: send the new one.
    const sub = Notifications.addPushTokenListener(async (t) => {
      if ((await getPref("push")) === "off") return;
      await request("/api/v1/devices", await getToken(), { method: "POST", body: JSON.stringify({ token: String(t.data), platform: Platform.OS }) }).catch(() => {});
    });
    return () => {
      stop = true;
      sub.remove();
    };
  }, [signedIn, getToken]);

  // An alert means something changed: show it on the open screen straight away.
  useEffect(() => {
    if (!native || !signedIn) return;
    const sub = Notifications.addNotificationReceivedListener(() => refreshOpenScreens());
    return () => sub.remove();
  }, [signedIn]);

  useEffect(() => {
    if (!native || !signedIn) return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const id = r?.notification.request.identifier ?? null;
      if (!r || handled.current === id) return;
      handled.current = id;
      openAlert(r);
    };
    // The alert that opened the app, then any tapped while it's running.
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [signedIn]);

  return null;
}
