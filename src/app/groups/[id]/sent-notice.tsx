"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** "Sent for approval", for a few seconds after sending. Then it folds away and doesn't come back on reload. */
export function SentNotice({ href }: { href: string }) {
  const [state, setState] = useState<"on" | "away" | "gone">("on");
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("sent");
    window.history.replaceState(window.history.state, "", url);
    const a = setTimeout(() => setState("away"), 4500);
    const b = setTimeout(() => setState("gone"), 4900);
    return () => (clearTimeout(a), clearTimeout(b));
  }, []);
  if (state === "gone") return null;
  return (
    <div role="status" className={`grid transition-all duration-300 ease-out ${state === "away" ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}>
      <div className="min-h-0 overflow-hidden">
        <Link href={href} className="pop-in mb-4 flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[15px] text-sky-900 transition hover:bg-sky-100">
          <span aria-hidden="true" className="text-xl">⏳</span>
          <span className="min-w-0 flex-1"><b>Sent for approval.</b> An admin or manager will review it.</span>
          <span className="text-sm font-semibold underline underline-offset-4">View</span>
        </Link>
      </div>
    </div>
  );
}
