"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { haptic } from "@/lib/haptics";
import { setNavDir } from "@/lib/nav-dir";
import { useSwipe } from "@/lib/use-swipe";

/**
 * Phones: swipe sideways on the home screen to move between Groups and Loans.
 * The page follows your finger, then slides away as the other one comes in.
 */
export function SwipeNav({ left, right, children }: { left?: string; right?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [x, setX] = useState(0);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (left) router.prefetch(left);
    if (right) router.prefetch(right);
  }, [router, left, right]);

  const go = (href: string, dir: "left" | "right") => {
    haptic();
    setSettling(true);
    setX(dir === "left" ? -60 : 60);
    setTimeout(() => {
      setNavDir(dir);
      router.push(href);
    }, 120);
  };
  const swipe = useSwipe({
    onLeft: right ? () => go(right, "left") : undefined,
    onRight: left ? () => go(left, "right") : undefined,
    onDrag: (dx, switched) => {
      if (window.innerWidth >= 1024) return;
      if (dx === null) {
        if (!switched) {
          setSettling(true);
          setX(0);
        }
        return;
      }
      setSettling(false);
      const allowed = (dx < 0 && right) || (dx > 0 && left);
      setX(allowed ? dx * 0.45 : dx * 0.12);
    },
  });
  return (
    <div
      className="min-h-[calc(100dvh-4rem)] touch-pan-y"
      style={{
        transform: x ? `translate3d(${x}px,0,0)` : undefined,
        opacity: x ? 1 - Math.min(Math.abs(x) / 300, 0.35) : undefined,
        transition: settling ? "transform 200ms var(--ease-out-soft), opacity 200ms var(--ease-out-soft)" : "none",
      }}
      onTransitionEnd={() => setSettling(false)}
      {...swipe}
    >
      {children}
    </div>
  );
}
