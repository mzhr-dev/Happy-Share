"use client";

import { useState } from "react";
import { useSharePicture } from "@/lib/use-share-picture";

/** Share the statement as a picture (or text), send it on WhatsApp, or copy the text. */
export function StatementActions({ text, fileName, card }: { text: string; fileName: string; card: React.ReactNode }) {
  const { cardRef, share, status } = useSharePicture({ fileName, text, ahead: false, pixelRatio: 2 });
  const [copied, setCopied] = useState(false);
  const label = { "": "Share picture", busy: "Preparing…", saved: "Saved", copied: "Copied" }[status];
  return (
    <>
      {/* Off-screen copy of the statement, without the printer animation, for the picture. */}
      <div aria-hidden="true" className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={cardRef} className="theme-light w-[420px] bg-paper p-7">
          {card}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={share} disabled={status === "busy"} className="btn-primary col-span-3 py-3.5 text-base shadow-lg sm:col-span-1">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" /></svg>
          {label}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn-secondary col-span-2 py-3 shadow-lg sm:col-span-1">
          WhatsApp text
        </a>
        <button
          type="button"
          className="btn-secondary py-3 shadow-lg"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
    </>
  );
}
