"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { haptic } from "@/lib/haptics";
import "@/lib/install-prompt"; // start listening for "install app" as early as possible

const TRIGGER = 72; // how far to pull (after resistance) before letting go refreshes

/**
 * Makes the web app behave like an installed one:
 * - no long-press menu, image dragging or pinch zoom outside text boxes
 * - pull down at the top of any page to refresh it (with a spinner)
 */
export function NativeFeel() {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const g = useRef<{ y0: number; x0: number; active: boolean } | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    const typing = (el: EventTarget | null) =>
      el instanceof HTMLElement && !!el.closest("input,textarea,select,[contenteditable],.selectable,.legal,.receipt");

    const onContext = (e: Event) => {
      if (!typing(e.target)) e.preventDefault();
    };
    const onDrag = (e: Event) => {
      if (e.target instanceof HTMLElement && e.target.closest("img,a,svg")) e.preventDefault();
    };
    const onGesture = (e: Event) => e.preventDefault(); // Safari pinch

    const onStart = (e: TouchEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.touches.length !== 1 ||
        window.scrollY > 0 ||
        el.closest("input,textarea,select,dialog,[data-no-ptr]") ||
        document.querySelector("dialog[open]")
      ) {
        g.current = null;
        return;
      }
      g.current = { y0: e.touches[0].clientY, x0: e.touches[0].clientX, active: false };
    };
    const onMove = (e: TouchEvent) => {
      const s = g.current;
      if (!s) return;
      const dy = e.touches[0].clientY - s.y0;
      const dx = e.touches[0].clientX - s.x0;
      if (!s.active) {
        if (dy < 6 || Math.abs(dx) > dy || window.scrollY > 0) {
          if (Math.abs(dx) > 6 || dy < -6) g.current = null;
          return;
        }
        s.active = true;
      }
      const next = Math.min(110, Math.max(0, dy * 0.5));
      if ((pullRef.current < TRIGGER) !== (next < TRIGGER)) haptic(next >= TRIGGER ? 10 : 4);
      pullRef.current = next;
      setPull(next);
      if (e.cancelable) e.preventDefault();
    };
    const onEnd = () => {
      const s = g.current;
      g.current = null;
      if (!s?.active) return;
      const go = pullRef.current >= TRIGGER;
      pullRef.current = 0;
      setPull(0);
      if (go) startRefresh(() => router.refresh());
    };

    document.addEventListener("contextmenu", onContext);
    document.addEventListener("dragstart", onDrag);
    document.addEventListener("gesturestart", onGesture);
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("dragstart", onDrag);
      document.removeEventListener("gesturestart", onGesture);
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const shown = refreshing ? TRIGGER * 0.75 : pull;
  if (!shown) return null;
  const ready = pull >= TRIGGER;
  return (
    <div
      aria-hidden={!refreshing}
      role={refreshing ? "status" : undefined}
      aria-label={refreshing ? "Refreshing" : undefined}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center"
      style={{ transform: `translateY(${shown - 44}px)`, transition: pull ? "none" : "transform 220ms ease-out" }}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-rule bg-sheet text-credit-700 shadow-[0_4px_14px_rgb(15_36_18/0.15)]">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          className={refreshing ? "ptr-spin" : ""}
          style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)`, opacity: Math.min(1, pull / TRIGGER), color: ready ? undefined : "var(--color-slate-400)" }}
        >
          <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      </div>
    </div>
  );
}
