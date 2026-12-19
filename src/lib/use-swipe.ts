"use client";

import { useRef } from "react";

type Opts = {
  onLeft?: () => void;
  onRight?: () => void;
  /** Called while the finger moves sideways (dx in px), and with null when it lifts. */
  onDrag?: (dx: number | null, switched: boolean) => void;
};

/**
 * Left/right swipe on an area (for switching tabs). Ignores swipes that start at
 * the very edge of the screen (that's the back gesture), mostly-vertical
 * scrolls, and swipes on rows that handle their own swipe. A swipe counts when
 * it goes a quarter of the screen, or is a quick flick.
 */
export function useSwipe({ onLeft, onRight, onDrag }: Opts) {
  const s = useRef<{ x: number; y: number; t: number; axis: "" | "x" | "y"; dx: number } | null>(null);
  return {
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0];
      const el = e.target as HTMLElement;
      const edge = 28;
      if (e.touches.length > 1 || t.clientX < edge || t.clientX > window.innerWidth - edge || el.closest("[data-swipe-row],input,textarea,select,[data-no-swipe]")) {
        s.current = null;
        return;
      }
      s.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: "", dx: 0 };
    },
    onTouchMove(e: React.TouchEvent) {
      const g = s.current;
      if (!g) return;
      const t = e.touches[0];
      const dx = t.clientX - g.x;
      const dy = t.clientY - g.y;
      if (!g.axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        g.axis = Math.abs(dx) > Math.abs(dy) * 1.5 ? "x" : "y";
      }
      if (g.axis !== "x") return;
      g.dx = dx;
      onDrag?.(dx, false);
    },
    onTouchEnd() {
      const g = s.current;
      s.current = null;
      if (!g || g.axis !== "x") return;
      const speed = Math.abs(g.dx) / Math.max(1, Date.now() - g.t);
      const go = Math.abs(g.dx) > window.innerWidth * 0.25 || (Math.abs(g.dx) > 40 && speed > 0.4);
      const fn = !go ? undefined : g.dx < 0 ? onLeft : onRight;
      fn?.();
      onDrag?.(null, !!fn);
    },
  };
}
