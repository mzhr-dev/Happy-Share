import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Spline_Sans_Mono } from "next/font/google";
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
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/"
      appearance={{ variables: { colorPrimary: "#108a00", fontFamily: "var(--font-body)", borderRadius: "12px" } }}
    >
      <html lang="en">
        <body className={`${body.variable} ${receipt.variable} min-h-dvh antialiased`}>{children}</body>
      </html>
    </ClerkProvider>
  );
}
