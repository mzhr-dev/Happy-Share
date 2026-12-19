"use client";

import { useEffect } from "react";

/** Closes any open ⋯ menu (a <details data-menu>) when you tap outside it or press Escape. */
export function MenuCloser() {
  useEffect(() => {
    const close = (e: Event) => {
      for (const d of document.querySelectorAll<HTMLDetailsElement>("details[data-menu][open]")) {
        if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return null;
}
