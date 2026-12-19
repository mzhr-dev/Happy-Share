"use client";

import { useSharePicture } from "@/lib/use-share-picture";

/** Share the letter as a PNG picture, or send the same words as a text message. */
export function ReminderActions({ fileName, text, card, fontClass }: { fileName: string; text: string; card: React.ReactNode; fontClass: string }) {
  const { cardRef, share, status } = useSharePicture({ fileName, text, background: "#eef2ec" });
  const label = { "": "Share as picture", busy: "Preparing…", saved: "Picture saved", copied: "Text copied" }[status];
  return (
    <div className="space-y-3">
      {/* Off-screen copy at a fixed size, turned into the picture. */}
      <div aria-hidden="true" className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={cardRef} className={`${fontClass} theme-light w-[420px] bg-slate-100 p-8`}>
          {card}
        </div>
      </div>
      <button type="button" onClick={share} disabled={status === "busy"} className="btn-primary w-full py-3.5">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" /></svg>
        {label}
      </button>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn-secondary w-full py-3.5">
        Send as text instead
      </a>
    </div>
  );
}
