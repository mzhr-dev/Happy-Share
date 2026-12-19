"use client";

import { ClerkLoading, UserProfile } from "@clerk/nextjs";

/**
 * Clerk's profile screens, shown as a normal full page: no popup, no side menu
 * (our Profile / Security switch above does that job), no card around it.
 */
export function ProfileManager() {
  return (
    <>
      <ClerkLoading>
        <p className="card px-5 py-10 text-center text-sm text-slate-500">Loading your profile…</p>
      </ClerkLoading>
      <UserProfile
      path="/account/profile"
      routing="path"
      appearance={{
        elements: {
          rootBox: "w-full!",
          cardBox: "w-full! max-w-none! shadow-none! border-0! rounded-2xl! bg-transparent! grid-cols-1!",
          navbar: "hidden!",
          navbarMobileMenuRow: "hidden!",
          scrollBox: "rounded-2xl! border! border-rule! shadow-none! bg-sheet!",
          pageScrollBox: "px-4! py-5! sm:px-6!",
          footer: "bg-transparent!",
        },
      }}
      />
    </>
  );
}
