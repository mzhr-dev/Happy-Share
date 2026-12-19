"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { haptic } from "@/lib/haptics";
import { setNavDir } from "@/lib/nav-dir";
import { prefetchFull } from "@/lib/prefetch";
import { slideTo } from "@/lib/slide";
import { useSwipe } from "@/lib/use-swipe";

/**
 * Phones: swipe sideways on the home screen to move between Groups and Loans.
 * The page follows your finger, then slides away as the other one slides in.
 */
export function SwipeNav({ left, right, children }: { left?: string; right?: string; children: React.ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (left) prefetchFull(router, left);
    if (right) prefetchFull(router, right);
  }, [router, left, right]);

  const els = () => (box.current ? [box.current] : []);
  const go = (href: string, dir: "left" | "right") => {
    haptic();
    setNavDir(dir);
    router.push(href);
    const w = window.innerWidth;
    slideTo(els(), dir === "left" ? -w * 0.35 : w * 0.35, { animate: true, fade: 2.5, ms: 200 });
  };
  const swipe = useSwipe({
    onLeft: right ? () => go(right, "left") : undefined,
    onRight: left ? () => go(left, "right") : undefined,
    onDrag: (dx, switched) => {
      if (window.innerWidth >= 1024) return;
      if (dx === null) {
        if (!switched) slideTo(els(), 0, { animate: true });
        return;
      }
      const allowed = (dx < 0 && right) || (dx > 0 && left);
      slideTo(els(), allowed ? dx * 0.5 : dx * 0.12);
    },
  });
  return (
    <div ref={box} className="min-h-[calc(100dvh-4rem)] touch-pan-y" {...swipe}>
      {children}
    </div>
  );
}
