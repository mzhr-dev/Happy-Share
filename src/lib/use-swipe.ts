"use client";

import { useRef } from "react";

/**
 * Left/right swipe on an area (for switching tabs). Ignores swipes that start at
 * the very edge of the screen (that's the phone's own back gesture), slow drags,
 * mostly-vertical scrolls, and swipes on rows that handle their own swipe.
 */
export function useSwipe({ onLeft, onRight }: { onLeft?: () => void; onRight?: () => void }) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0];
      const el = e.target as HTMLElement;
      const edge = 24;
      if (e.touches.length > 1 || t.clientX < edge || t.clientX > window.innerWidth - edge || el.closest("[data-swipe-row],input,textarea,select,[data-no-swipe]")) {
        start.current = null;
        return;
      }
      start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    },
    onTouchEnd(e: React.TouchEvent) {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Date.now() - s.t > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (dx < 0) onLeft?.();
      else onRight?.();
    },
  };
}
