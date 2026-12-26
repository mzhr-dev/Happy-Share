import { ClerkProvider, useAuth, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { openCache, savedOwner } from "./cache";
import { AuthFlowsCtx, testFlows, useClerkAuthFlows } from "./auth-flows";

/**
 * Who is signed in. Normally this is Clerk (the same accounts as the website).
 * EXPO_PUBLIC_TEST_AUTH=1 is only for testing screens in a browser on a
 * developer's machine; the server still checks every request either way.
 */
type Session = {
  /** The sign-in check has finished. */
  ready: boolean;
  /** Before `ready`: whether this phone was signed in last time. */
  signedIn: boolean;
  photo: string | null;
  getToken: () => Promise<string | null>;
  /** A brand-new token from Clerk, skipping the saved one (used when the server says the old one is stale). */
  freshToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const WAIT_MS = 4000;
const Ctx = createContext<Session | null>(null);
const TEST = process.env.EXPO_PUBLIC_TEST_AUTH === "1";
const KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

function ClerkSession({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken, signOut } = useAuth();
  // Until Clerk has checked the sign-in (it can't without internet), show the last person's saved
  // screens. The server still checks every request, so this only ever shows what was already here.
  const [remembered, setRemembered] = useState(savedOwner);
  const person = isLoaded ? (isSignedIn && userId ? userId : null) : remembered;
  // Before any screen draws: open this person's saved screens, or wipe them when signed out.
  openCache(person);

  // Requests made before Clerk is ready wait for it, for a moment.
  const loaded = useRef(isLoaded);
  const waiting = useRef<(() => void)[]>([]);
  const clerkToken = useRef(getToken);
  useEffect(() => {
    clerkToken.current = getToken;
    loaded.current = isLoaded;
    if (isLoaded) waiting.current.splice(0).forEach((go) => go());
  }, [isLoaded, getToken]);
  const { user } = useUser();
  const flows = useClerkAuthFlows();
  const value = useMemo<Session>(
    () => ({
      ready: isLoaded,
      signedIn: person !== null,
      photo: user?.hasImage ? user.imageUrl : null,
      // Right after the app opens, the saved token can be stale or missing for a moment: ask Clerk again.
      getToken: async () => {
        try {
          if (!loaded.current)
            await new Promise<void>((go) => {
              waiting.current.push(go);
              setTimeout(go, WAIT_MS);
            });
          if (!loaded.current) return null;
          return (await clerkToken.current()) ?? (await clerkToken.current({ skipCache: true }));
        } catch {
          return null;
        }
      },
      freshToken: async () => {
        try {
          return loaded.current ? await clerkToken.current({ skipCache: true }) : null;
        } catch {
          return null;
        }
      },
      signOut: async () => {
        setRemembered(null);
        openCache(null);
        await signOut();
      },
    }),
    // getToken: a new one means the sign-in changed, so screens load again.
    [isLoaded, person, getToken, signOut, user], // eslint-disable-line react-hooks/exhaustive-deps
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
  if (TEST) {
    openCache(/(?:^|; )as=([^;]+)/.exec(globalThis.document?.cookie ?? "")?.[1] ?? null);
    return (
      <Ctx.Provider value={testSession}>
        <AuthFlowsCtx.Provider value={testFlows}>{children}</AuthFlowsCtx.Provider>
      </Ctx.Provider>
    );
  }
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
