import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Spline_Sans_Mono } from "next/font/google";
import { AppLock } from "@/components/app-lock";
import { NativeFeel } from "@/components/native-feel";
import { NavMotion } from "@/components/nav-motion";
import { PushKeeper } from "@/components/notify-ui";
import "./globals.css";

// Instrument Sans: one clean family for everything, with clear figures for money.
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });
// Spline Sans Mono: only on receipts, which are printed in mono.
const receipt = Spline_Sans_Mono({ variable: "--font-receipt", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Paynest: shared expenses", template: "%s · Paynest" },
  description: "Track shared expenses with roommates, friends and partners. See who owes whom and settle up in the fewest payments.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Paynest", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#161f19" },
  ],
  width: "device-width",
  initialScale: 1,
  // An app screen, not a document: no pinch zoom, and draw under notches (pages pad themselves).
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content", // the keyboard shrinks the page, so bottom buttons stay visible
};

// Saved choice ("light", "dark", or nothing = follow the phone) lives in localStorage.
const THEME_SCRIPT = `(function(){
  var m = window.matchMedia("(prefers-color-scheme: dark)");
  function apply(){
    var t = null; try { t = localStorage.getItem("theme"); } catch (e) {}
    var dark = t === "dark" || (t !== "light" && m.matches);
    document.documentElement.classList.toggle("dark", dark);
    document.querySelectorAll('meta[name="theme-color"]').forEach(function(el){ el.setAttribute("content", dark ? "#161f19" : "#ffffff"); });
  }
  window.__applyTheme = apply;
  apply();
  m.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", apply);
})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/"
      localization={{
        // Plainer labels on the profile screens.
        userProfile: {
          start: {
            profileSection: { title: "You", primaryButton: "Edit" },
            emailAddressesSection: { title: "Email", primaryButton: "Add another email" },
            connectedAccountsSection: { title: "Signed in with", primaryButton: "Connect an account" },
            passwordSection: { title: "Password", primaryButton__setPassword: "Set a password", primaryButton__updatePassword: "Change password" },
            activeDevicesSection: { title: "Where you're signed in", destructiveAction: "Sign out of this device" },
          },
        },
      }}
      appearance={{
        // Theme colours, so the login screens follow light and dark mode too.
        variables: {
          colorPrimary: "var(--color-credit-700)",
          colorPrimaryForeground: "var(--color-on-accent)",
          colorBackground: "var(--color-sheet)",
          colorForeground: "var(--color-ink)",
          colorMutedForeground: "var(--color-slate-500)",
          colorInput: "var(--color-sheet)",
          colorInputForeground: "var(--color-ink)",
          colorNeutral: "var(--color-ink)",
          colorDanger: "var(--color-debit-700)",
          fontFamily: "var(--font-body)",
          borderRadius: "12px",
        },
      }}
    >
      <html lang="en" suppressHydrationWarning>
        <head>
          {/* Picks light or dark before the page paints, so there's no flash. */}
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        </head>
        <body className={`${body.variable} ${receipt.variable} min-h-dvh antialiased`}>
          <NativeFeel />
          <NavMotion />
          <PushKeeper />
          <AppLock />
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
