"use client";

import { useState } from "react";

/** Share / Edit under a receipt. Edit unfolds the form in place. */
export function ReceiptActions({ text, editForm, deleteButton }: { text: string; editForm: React.ReactNode; deleteButton: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // closed the share sheet: fall through to copying
      }
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={share} className="btn-secondary py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" /></svg>
          {copied ? "Copied" : "Share"}
        </button>
        <button type="button" onClick={() => setEditing(!editing)} aria-expanded={editing} className={editing ? "btn-primary py-3" : "btn-secondary py-3"}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>
          {editing ? "Close" : "Edit"}
        </button>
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
