import { createSign } from "node:crypto";

/**
 * Sends alerts to the Paynest phone app through Firebase Cloud Messaging
 * (HTTP v1). Needs the FIREBASE_SERVICE_ACCOUNT environment variable: the
 * whole service-account JSON file from Firebase, pasted as one value. Without
 * it, phone alerts are simply skipped.
 */
type ServiceAccount = { project_id: string; client_email: string; private_key: string };

let account: ServiceAccount | null | undefined;
function serviceAccount(): ServiceAccount | null {
  if (account !== undefined) return account;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  account = null;
  if (!raw) return null;
  try {
    const a = JSON.parse(raw) as ServiceAccount;
    if (a.project_id && a.client_email && a.private_key) account = { ...a, private_key: a.private_key.replace(/\\n/g, "\n") };
    else console.error("FIREBASE_SERVICE_ACCOUNT is missing project_id, client_email or private_key");
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT is not valid JSON");
  }
  return account;
}

export const fcmReady = () => !!serviceAccount();

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

let cached: { token: string; until: number } | null = null;

/** A short-lived Google access token, made from the service account (cached for most of its hour). */
async function accessToken(a: ServiceAccount) {
  if (cached && cached.until > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({ iss: a.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  );
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(a.private_key).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claims}.${signature}` }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, until: Date.now() + (data.expires_in - 300) * 1000 };
  return data.access_token;
}

export type PhoneAlert = { title: string; body: string; url: string; tag: string; badge: number };

/**
 * Sends one alert to one phone. Answers "gone" when Firebase says the token
 * no longer works (app removed, or alerts reset), so it can be forgotten.
 */
export async function sendToPhone(token: string, alert: PhoneAlert): Promise<"sent" | "gone" | "failed"> {
  const a = serviceAccount();
  if (!a) return "failed";
  try {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken(a)}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          notification: { title: alert.title, body: alert.body },
          data: { url: alert.url, tag: alert.tag },
          android: {
            priority: "HIGH",
            ttl: "86400s",
            notification: { channel_id: "default", tag: alert.tag, notification_count: alert.badge, color: "#14a800", icon: "notification_icon" },
          },
        },
      }),
    });
    if (res.ok) return "sent";
    const text = await res.text();
    if (res.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(text)) return "gone";
    if (res.status === 400 && /INVALID_ARGUMENT/.test(text) && /token/i.test(text)) return "gone";
    console.error("fcm failed", res.status, text.slice(0, 300));
    return "failed";
  } catch (e) {
    console.error("fcm failed", (e as Error).message);
    return "failed";
  }
}
