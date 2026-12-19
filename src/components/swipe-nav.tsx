"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { haptic } from "@/lib/haptics";
import { useSwipe } from "@/lib/use-swipe";

/** Phones: swipe sideways on the home screen to move between Groups and Loans. */
export function SwipeNav({ left, right, children }: { left?: string; right?: string; children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    if (left) router.prefetch(left);
    if (right) router.prefetch(right);
  }, [router, left, right]);
  const swipe = useSwipe({
    onLeft: right ? () => (haptic(), router.push(right)) : undefined,
    onRight: left ? () => (haptic(), router.push(left)) : undefined,
  });
  return (
    <div className="min-h-[calc(100dvh-4rem)]" {...swipe}>
      {children}
    </div>
  );
}
