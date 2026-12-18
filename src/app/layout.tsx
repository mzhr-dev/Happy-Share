import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Hisaab: shared expenses", template: "%s · Hisaab" },
  description: "Track shared expenses with roommates, friends and partners. See who owes whom and settle up in the fewest payments.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Hisaab", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/"
      appearance={{ variables: { colorPrimary: "#047857", fontFamily: "var(--font-geist-sans)" } }}
    >
      <html lang="en">
        <body className={`${geistSans.variable} ${geistMono.variable} min-h-dvh antialiased`}>{children}</body>
      </html>
    </ClerkProvider>
  );
}
