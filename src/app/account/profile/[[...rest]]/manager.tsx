"use client";

import { ClerkLoading, UserProfile } from "@clerk/nextjs";

/**
 * Clerk's profile screens as a normal full page. The look comes from the
 * ".pn-profile" rules in globals.css, so each section reads like our own cards.
 */
export function ProfileManager() {
  return (
    <div className="pn-profile">
      <ClerkLoading>
        <div className="space-y-3.5" aria-label="Loading your profile">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-50" />
          ))}
        </div>
      </ClerkLoading>
      <UserProfile path="/account/profile" routing="path" />
    </div>
  );
}
