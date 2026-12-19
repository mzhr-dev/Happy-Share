"use client";

import { useEffect, useRef, useState } from "react";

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
}: {
  text: string;
  fileName: string;
  card: React.ReactNode; // the receipt, drawn off screen and turned into the picture
  editForm: React.ReactNode;
  deleteButton: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<"" | "busy" | "saved" | "copied">("");
  const cardRef = useRef<HTMLDivElement>(null);
  const picture = useRef<Promise<File | null> | null>(null);

  // Make the picture once fonts have loaded, so tapping Share opens the share sheet straight away.
  function makePicture() {
    picture.current ??= (async () => {
      try {
        await document.fonts.ready;
        const { toBlob } = await import("html-to-image");
        const node = cardRef.current!;
        const blob = await toBlob(node, { pixelRatio: 3, backgroundColor: "#f5f7f4", width: node.offsetWidth, height: node.offsetHeight });
        return blob ? new File([blob], fileName, { type: "image/png" }) : null;
      } catch {
        picture.current = null;
        return null;
      }
    })();
    return picture.current;
  }
  useEffect(() => {
    const t = setTimeout(makePicture, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(s: typeof status) {
    setStatus(s);
    setTimeout(() => setStatus(""), 2000);
  }

  async function share() {
    setStatus("busy");
    const file = await makePicture();
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName.replace(/\.png$/, "") });
        setStatus("");
      } catch {
        setStatus(""); // closed the share sheet
      }
      return;
    }
    if (file) {
      // No share sheet (most computers): download the picture instead.
      const url = URL.createObjectURL(file);
      const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return flash("saved");
    }
    await navigator.clipboard.writeText(text);
    flash("copied");
  }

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

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={share} disabled={status === "busy"} className="btn-secondary py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" /></svg>
          {label}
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
