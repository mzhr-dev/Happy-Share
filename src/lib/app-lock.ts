"use client";

/*
 * App lock with the phone's fingerprint or face unlock (WebAuthn, the same
 * system as passkeys). It's a privacy screen for this device: the key never
 * leaves the phone, and nothing is sent to our server. The Paynest login is
 * still what protects the account itself.
 */

const KEY = "paynest.lock"; // { id: base64url credential id }, on this device only
export const UNLOCKED = "paynest.unlocked"; // this app session is unlocked
export const HIDDEN_AT = "paynest.hiddenAt";
export const RELOCK_AFTER_MS = 60_000; // lock again after a minute in the background

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function lockId(): string | null {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") as { id?: string } | null)?.id ?? null;
  } catch {
    return null;
  }
}

export async function lockAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

/** Asks for a fingerprint once to set the lock up. */
export async function enableLock(): Promise<{ error?: string }> {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "Paynest", id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "Paynest app lock", displayName: "Paynest app lock" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        attestation: "none",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return { error: "The lock wasn't set up." };
    localStorage.setItem(KEY, JSON.stringify({ id: b64(cred.rawId) }));
    sessionStorage.setItem(UNLOCKED, "1");
    return {};
  } catch (e) {
    return { error: e instanceof DOMException && e.name === "NotAllowedError" ? "Cancelled. Try again when you're ready." : "This phone couldn't set up the lock." };
  }
}

/** Asks for the fingerprint. True only if the phone confirmed it was really you. */
export async function verifyLock(): Promise<boolean> {
  const id = lockId();
  if (!id) return true;
  try {
    const a = (await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(id) }],
        userVerification: "required",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!a) return false;
    // Byte 32 of authenticatorData holds the flags; 0x04 = the user was verified (fingerprint, face or PIN).
    const flags = new Uint8Array((a.response as AuthenticatorAssertionResponse).authenticatorData)[32];
    const ok = (flags & 0x04) !== 0;
    if (ok) sessionStorage.setItem(UNLOCKED, "1");
    return ok;
  } catch {
    return false;
  }
}

export function disableLock() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(UNLOCKED);
}
