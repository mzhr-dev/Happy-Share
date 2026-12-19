import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { tokenCache } from "@clerk/expo/token-cache";
import { createContext, useContext, useMemo } from "react";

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
  signIn: (mode: "sign-in" | "sign-up") => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);
const TEST = process.env.EXPO_PUBLIC_TEST_AUTH === "1";
const KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

function ClerkSession({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const { startHostedAuth } = useHostedAuth();
  const value = useMemo<Session>(
    () => ({
      ready: isLoaded,
      signedIn: !!isSignedIn,
      photo: user?.hasImage ? user.imageUrl : null,
      getToken: () => getToken(),
      signIn: async (mode) => {
        await startHostedAuth({ mode });
      },
      signOut: () => signOut(),
    }),
    [isLoaded, isSignedIn, getToken, signOut, user, startHostedAuth],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const testSession: Session = {
  ready: true,
  signedIn: true,
  photo: null,
  getToken: async () => null,
  signIn: async () => {},
  signOut: async () => {},
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  if (TEST) return <Ctx.Provider value={testSession}>{children}</Ctx.Provider>;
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
