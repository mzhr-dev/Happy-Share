import { useSignIn, useSignUp } from "@clerk/expo";
import { useSignInWithGoogle } from "@clerk/expo/google";
import { createContext, useContext, useMemo } from "react";
import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * Signing in and up inside the app, with no browser: email and password (with
 * the email code Clerk sends for new accounts and new phones), password reset,
 * and Google through Android's own account picker.
 *
 * Every step answers "done" (signed in), "code" (an email code was sent and
 * is needed next) or an error message to show.
 */
export type Step = { ok: true; next: "done" | "code" } | { ok: false; error: string };

export type AuthFlows = {
  /** Google is offered only on a phone, once its client ID is in the build. */
  googleReady: boolean;
  google: () => Promise<Step>;
  signIn: (email: string, password: string) => Promise<Step>;
  signUp: (firstName: string, email: string, password: string) => Promise<Step>;
  /** Checks the email code for whichever of the above asked for one. */
  verify: (code: string) => Promise<Step>;
  resend: () => Promise<Step>;
  startReset: (email: string) => Promise<Step>;
  finishReset: (code: string, password: string) => Promise<Step>;
};

/** The Google Web client ID is public; it lives in app.json "extra" (or the environment). */
const GOOGLE_ID = (Constants.expoConfig?.extra?.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID as string | undefined) || process.env.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_READY = Platform.OS === "android" && !!GOOGLE_ID;

/** Clerk's errors carry a friendly long message; fall back to the short one. */
export function errorText(e: unknown): string {
  const x = e as { errors?: { longMessage?: string; message?: string }[]; longMessage?: string; message?: string } | null;
  const msg = x?.errors?.[0]?.longMessage ?? x?.errors?.[0]?.message ?? x?.longMessage ?? x?.message;
  return msg || "Something went wrong. Check your internet and try again.";
}

const fail = (e: unknown): Step => ({ ok: false, error: errorText(e) });
const done: Step = { ok: true, next: "done" };
const code: Step = { ok: true, next: "code" };

/** Which flow the email code belongs to. */
let pending: "sign-in" | "sign-up" | null = null;

export function useClerkAuthFlows(): AuthFlows {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const { startGoogleAuthenticationFlow } = useSignInWithGoogle();

  return useMemo<AuthFlows>(() => {
    const finishSignIn = async (): Promise<Step> => {
      const s = signIn.status;
      if (s === "complete") {
        const { error } = await signIn.finalize();
        return error ? fail(error) : done;
      }
      if (s === "needs_client_trust" || s === "needs_second_factor") {
        const { error } = await signIn.mfa.sendEmailCode();
        if (error) return fail(error);
        pending = "sign-in";
        return code;
      }
      return { ok: false, error: "This account needs a step the app can't do yet. Please sign in on the website." };
    };

    return {
      googleReady: GOOGLE_READY,
      google: async () => {
        try {
          const r = await startGoogleAuthenticationFlow();
          if (r.createdSessionId && r.setActive) {
            await r.setActive({ session: r.createdSessionId });
            return done;
          }
          return { ok: false, error: "Google sign-in didn't finish. Please try again." };
        } catch (e) {
          const m = errorText(e);
          // Closing Google's account picker isn't an error worth showing.
          if (/cancel/i.test(m)) return { ok: false, error: "" };
          return { ok: false, error: m };
        }
      },
      signIn: async (email, password) => {
        try {
          const { error } = await signIn.password({ identifier: email.trim(), password });
          if (error) return fail(error);
          return await finishSignIn();
        } catch (e) {
          return fail(e);
        }
      },
      signUp: async (firstName, email, password) => {
        try {
          const { error } = await signUp.password({ firstName: firstName.trim(), emailAddress: email.trim(), password });
          if (error) return fail(error);
          if (signUp.status === "complete") {
            const r = await signUp.finalize();
            return r.error ? fail(r.error) : done;
          }
          const sent = await signUp.verifications.sendEmailCode();
          if (sent.error) return fail(sent.error);
          pending = "sign-up";
          return code;
        } catch (e) {
          return fail(e);
        }
      },
      verify: async (c) => {
        try {
          if (pending === "sign-up") {
            const { error } = await signUp.verifications.verifyEmailCode({ code: c.trim() });
            if (error) return fail(error);
            if (signUp.status !== "complete") return { ok: false, error: "That code didn't work. Check it and try again." };
            const r = await signUp.finalize();
            return r.error ? fail(r.error) : done;
          }
          const { error } = await signIn.mfa.verifyEmailCode({ code: c.trim() });
          if (error) return fail(error);
          return await finishSignIn();
        } catch (e) {
          return fail(e);
        }
      },
      resend: async () => {
        try {
          const { error } = pending === "sign-up" ? await signUp.verifications.sendEmailCode() : await signIn.mfa.sendEmailCode();
          return error ? fail(error) : code;
        } catch (e) {
          return fail(e);
        }
      },
      startReset: async (email) => {
        try {
          const made = await signIn.create({ identifier: email.trim() });
          if (made.error) return fail(made.error);
          const { error } = await signIn.resetPasswordEmailCode.sendCode();
          return error ? fail(error) : code;
        } catch (e) {
          return fail(e);
        }
      },
      finishReset: async (c, password) => {
        try {
          const v = await signIn.resetPasswordEmailCode.verifyCode({ code: c.trim() });
          if (v.error) return fail(v.error);
          const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
          if (error) return fail(error);
          return await finishSignIn();
        } catch (e) {
          return fail(e);
        }
      },
    };
  }, [signIn, signUp, startGoogleAuthenticationFlow]);
}

/** Pretend flows for testing the screens in a browser (EXPO_PUBLIC_TEST_AUTH=1). */
const wait = () => new Promise((r) => setTimeout(r, 500));
export const testFlows: AuthFlows = {
  googleReady: true,
  google: async () => (await wait(), done),
  signIn: async () => (await wait(), code),
  signUp: async () => (await wait(), code),
  verify: async (c) => (await wait(), c === "000000" ? { ok: false, error: "Incorrect code" } : done),
  resend: async () => (await wait(), code),
  startReset: async () => (await wait(), code),
  finishReset: async () => (await wait(), done),
};

export const AuthFlowsCtx = createContext<AuthFlows>(testFlows);
export const useAuthFlows = () => useContext(AuthFlowsCtx);
