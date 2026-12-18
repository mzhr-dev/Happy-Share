"use client";

import { useState } from "react";

export function ShareReport({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid grid-cols-[2fr_1fr] gap-3">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-primary py-3.5 text-base shadow-lg"
      >
        Share on WhatsApp
      </a>
      <button
        type="button"
        className="btn-secondary py-3.5 text-base shadow-lg"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied ✓" : "Copy text"}
      </button>
    </div>
  );
}
