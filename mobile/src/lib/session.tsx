import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { createContext, useContext, useMemo } from "react";
import { AuthFlowsCtx, testFlows, useClerkAuthFlows } from "./auth-flows";

/**
 * Who is signed in. Normally this is Clerk (the same accounts as the website).
 * EXPO_PUBLIC_TEST_AUTH=1 is only for testing screens in a browser on a
 * developer's machine; the server still checks every request either way.
 */
type Session = {
  ready: boolean;
  signedIn: boolean;
  photo: string | null;
  getToken: () => Promise<string | null>;
  /** A brand-new token from Clerk, skipping the saved one (used when the server says the old one is stale). */
  freshToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);
const TEST = process.env.EXPO_PUBLIC_TEST_AUTH === "1";
const KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

function ClerkSession({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const flows = useClerkAuthFlows();
  const value = useMemo<Session>(
    () => ({
      ready: isLoaded,
      signedIn: !!isSignedIn,
      photo: user?.hasImage ? user.imageUrl : null,
      // Right after the app opens, the saved token can be stale or missing for a moment: ask Clerk again.
      getToken: async () => {
        try {
          return (await getToken()) ?? (await getToken({ skipCache: true }));
        } catch {
          return null;
        }
      },
      freshToken: async () => {
        try {
          return await getToken({ skipCache: true });
        } catch {
          return null;
        }
      },
      signOut: () => signOut(),
    }),
    [isLoaded, isSignedIn, getToken, signOut, user],
  );
  return (
    <Ctx.Provider value={value}>
      <AuthFlowsCtx.Provider value={flows}>{children}</AuthFlowsCtx.Provider>
    </Ctx.Provider>
  );
}

const testSession: Session = {
  ready: true,
  signedIn: true,
  photo: null,
  getToken: async () => null,
  freshToken: async () => null,
  signOut: async () => {},
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  if (TEST)
    return (
      <Ctx.Provider value={testSession}>
        <AuthFlowsCtx.Provider value={testFlows}>{children}</AuthFlowsCtx.Provider>
      </Ctx.Provider>
    );
  return (
    <ClerkProvider publishableKey={KEY} tokenCache={tokenCache}>
      <ClerkSession>{children}</ClerkSession>
    </ClerkProvider>
  );
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside SessionProvider");
  return s;
}
