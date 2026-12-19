"use client";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";

export function SignOut() {
  const { signOut } = useClerk();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        signOut({ redirectUrl: "/" });
      }}
      className="btn-secondary w-full py-3.5 text-[15px]"
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
