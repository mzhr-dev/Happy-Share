import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

// Atkinson Hyperlegible: made for legibility, with very distinct numbers (money, in sunlight).
const body = Atkinson_Hyperlegible({ variable: "--font-body", subsets: ["latin"], weight: ["400", "700"] });
// Bricolage Grotesque: headings and big amounts.
const display = Bricolage_Grotesque({ variable: "--font-display-face", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "Hisaab: shared expenses", template: "%s · Hisaab" },
  description: "Track shared expenses with roommates, friends and partners. See who owes whom and settle up in the fewest payments.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Hisaab", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#1f2a44",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/"
      appearance={{ variables: { colorPrimary: "#1f2a44", fontFamily: "var(--font-body)", borderRadius: "8px" } }}
    >
      <html lang="en">
        <body className={`${body.variable} ${display.variable} min-h-dvh antialiased`}>{children}</body>
      </html>
    </ClerkProvider>
  );
}
