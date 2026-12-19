"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "@/lib/haptics";
import { setNavDir } from "@/lib/nav-dir";

const EDGE = 28; // start the swipe this close to the left edge

/**
 * Phones: drag from the left edge of the screen to go back. The page follows
 * your finger and a small arrow grows at the edge; let go past a third of the
 * screen (or flick) to go back, or earlier to stay.
 */
export function SwipeBack({ href }: { href: string }) {
  const router = useRouter();
  const arrow = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    router.prefetch(href);
    let s: { x0: number; y0: number; t0: number; axis: "" | "x" | "y"; dx: number } | null = null;
    const els = () => Array.from(document.querySelectorAll<HTMLElement>("main, [data-slide]"));
    const move = (x: number, animate: boolean) => {
      const w = window.innerWidth;
      els().forEach((el) => {
        el.style.transition = animate ? "transform 220ms var(--ease-out-soft), opacity 220ms var(--ease-out-soft)" : "none";
        el.style.transform = x ? `translate3d(${x}px,0,0)` : "";
        el.style.opacity = x ? String(1 - Math.min(x / w, 1) * 0.35) : "";
      });
      const a = arrow.current;
      if (a) {
        const p = Math.min(x / (w * 0.33), 1);
        a.style.transition = animate ? "all 200ms var(--ease-out-soft)" : "none";
        a.style.opacity = String(p);
        a.style.transform = `translate3d(${p * 14}px,-50%,0) scale(${0.6 + p * 0.4})`;
        a.dataset.ready = p >= 1 ? "1" : "";
      }
    };

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target as HTMLElement;
      if (e.touches.length !== 1 || t.clientX > EDGE || window.innerWidth >= 1024 || document.querySelector("dialog[open],[data-locked]") || el.closest("input,textarea,select")) {
        s = null;
        return;
      }
      s = { x0: t.clientX, y0: t.clientY, t0: Date.now(), axis: "", dx: 0 };
    };
    const onMove = (e: TouchEvent) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x0;
      const dy = t.clientY - s.y0;
      if (!s.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        s.axis = dx > 0 && dx > Math.abs(dy) * 1.2 ? "x" : "y";
        if (s.axis === "y") {
          s = null;
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      const was = s.dx >= window.innerWidth * 0.33;
      s.dx = Math.max(0, dx);
      if (was !== s.dx >= window.innerWidth * 0.33) haptic(6);
      move(s.dx, false);
    };
    const onEnd = () => {
      const g = s;
      s = null;
      if (!g || g.axis !== "x") return;
      const w = window.innerWidth;
      const speed = g.dx / Math.max(1, Date.now() - g.t0);
      if (g.dx > w * 0.33 || (g.dx > 40 && speed > 0.45)) {
        haptic();
        move(w, true);
        setTimeout(() => {
          setNavDir("back");
          router.push(href);
        }, 180);
      } else {
        move(0, true);
      }
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [href, router]);

  if (!mounted) return null;
  // Rendered into <body>: the blurred header would otherwise pin it to the header.
  return createPortal(
    <div ref={arrow} aria-hidden="true" className="swipe-back-arrow">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </div>,
    document.body,
  );
}
