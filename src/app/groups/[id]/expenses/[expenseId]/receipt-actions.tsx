"use client";

import Link from "next/link";
import { useState } from "react";
import { useSharePicture } from "@/lib/use-share-picture";

/**
 * Share / Edit under a receipt. Share sends the receipt as a PNG picture that
 * looks just like it does on screen (falls back to text if that isn't possible).
 * Edit unfolds the form in place.
 */
export function ReceiptActions({
  text,
  fileName,
  card,
  editForm,
  deleteButton,
  quoteHref,
}: {
  text: string;
  fileName: string;
  card: React.ReactNode; // the receipt, drawn off screen and turned into the picture
  /** null: this person may not change it. */
  editForm: React.ReactNode | null;
  deleteButton: React.ReactNode;
  quoteHref?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { cardRef, share, status } = useSharePicture({ fileName, text });

  const label = { "": "Share", busy: "Preparing…", saved: "Saved", copied: "Copied" }[status];

  return (
    <div>
      {/* Off screen copy of the receipt, without the printer animation. */}
      <div aria-hidden="true" className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={cardRef} className="theme-light w-[400px] bg-paper p-7">
          {card}
          <div className="mt-5 flex items-center justify-center gap-2 text-[13px] font-semibold text-slate-500">
            <svg width="18" height="18" viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" rx="15" fill="#108a00" />
              <g transform="translate(0 -4)">
                <path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" />
                <circle cx="32" cy="32.5" r="8.5" fill="#fff" />
              </g>
            </svg>
            paynest
          </div>
        </div>
      </div>

      <div className={`grid gap-3 ${quoteHref && editForm ? "grid-cols-3" : "grid-cols-2"}`}>
        <button type="button" onClick={share} disabled={status === "busy"} className="btn-secondary py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" /></svg>
          {label}
        </button>
        {editForm && <button type="button" onClick={() => setEditing(!editing)} aria-expanded={editing} className={editing ? "btn-primary py-3" : "btn-secondary py-3"}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>
          {editing ? "Close" : "Edit"}
        </button>}
        {quoteHref && (
          <Link href={quoteHref} className="btn-secondary py-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
            <span className="sm:hidden">Quote</span>
            <span className="hidden sm:inline">Quote in chat</span>
          </Link>
        )}
      </div>
      {editing && (
        <div className="unfold mt-6">
          <h2 className="mb-3 section-title">Change this expense</h2>
          {editForm}
          <div className="pb-6">{deleteButton}</div>
        </div>
      )}
    </div>
  );
}
