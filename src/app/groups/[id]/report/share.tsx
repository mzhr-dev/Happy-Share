"use client";

import { useState } from "react";

export function ShareReport({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid grid-cols-[3fr_2fr] gap-3">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-primary py-3.5 text-base shadow-lg"
      >
        <span className="whitespace-nowrap"><span className="max-[379px]:hidden">Share on </span>WhatsApp</span>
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
        <span className="whitespace-nowrap">{copied ? "Copied ✓" : "Copy text"}</span>
      </button>
    </div>
  );
}
