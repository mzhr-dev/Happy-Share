"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { haptic } from "@/lib/haptics";

const OPEN = 92; // width of the red Delete button behind the row

/**
 * A list row you can swipe left to show a red Delete button, like a phone's
 * mail app. Vertical scrolling still works as normal.
 */
export function SwipeRow({
  children,
  onDelete,
  className = "",
  label = "Delete",
}: {
  children: React.ReactNode;
  onDelete: () => Promise<unknown>;
  className?: string;
  label?: string;
}) {
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();
  const rowRef = useRef<HTMLLIElement>(null);
  const g = useRef<{ x0: number; y0: number; base: number; axis: "" | "x" | "y" } | null>(null);

  // Tapping anywhere else closes an open row.
  useEffect(() => {
    if (x === 0) return;
    const off = (e: TouchEvent | MouseEvent) => {
      if (!rowRef.current?.contains(e.target as Node)) setX(0);
    };
    document.addEventListener("touchstart", off, { passive: true });
    document.addEventListener("mousedown", off);
    return () => {
      document.removeEventListener("touchstart", off);
      document.removeEventListener("mousedown", off);
    };
  }, [x]);

  return (
    <li ref={rowRef} data-swipe-row className={`relative overflow-hidden ${className}`}>
      <button
        type="button"
        tabIndex={x ? 0 : -1}
        aria-hidden={x ? undefined : true}
        disabled={pending}
        onClick={() => start(async () => { haptic(14); await onDelete(); setX(0); })}
        className="absolute inset-y-0 right-0 flex items-center justify-center bg-debit-700 font-semibold text-white"
        style={{ width: OPEN }}
      >
        {pending ? "…" : label}
      </button>
      <div
        className="relative bg-sheet"
        style={{
          transform: `translateX(${x}px)`,
          transition: dragging ? "none" : "transform 260ms cubic-bezier(0.2,0.8,0.2,1)",
          touchAction: "pan-y",
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          g.current = { x0: t.clientX, y0: t.clientY, base: x, axis: "" };
        }}
        onTouchMove={(e) => {
          const s = g.current;
          if (!s) return;
          const t = e.touches[0];
          const dx = t.clientX - s.x0;
          const dy = t.clientY - s.y0;
          if (!s.axis) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            s.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            if (s.axis === "x") setDragging(true);
          }
          if (s.axis !== "x") return;
          e.stopPropagation();
          const next = Math.min(0, Math.max(-OPEN - 24, s.base + dx));
          if ((x > -OPEN / 2) !== (next > -OPEN / 2)) haptic(6);
          setX(next);
        }}
        onTouchEnd={(e) => {
          const s = g.current;
          g.current = null;
          if (!s || s.axis !== "x") return;
          e.stopPropagation();
          setDragging(false);
          setX(x < -OPEN / 2 ? -OPEN : 0);
        }}
        onClickCapture={(e) => {
          // A tap on an open row closes it instead of opening the row's link.
          if (x !== 0) {
            e.preventDefault();
            e.stopPropagation();
            setX(0);
          }
        }}
      >
        {children}
      </div>
    </li>
  );
}
