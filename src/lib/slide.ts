/** Moves elements with the finger (no transition) or animates them (transition), straight on the DOM so it stays smooth. */
export function slideTo(els: HTMLElement[], x: number, { animate = false, fade = 0.35, width = window.innerWidth, ms = 220 } = {}) {
  for (const el of els) {
    el.style.transition = animate ? `transform ${ms}ms cubic-bezier(0.2,0.8,0.2,1), opacity ${ms}ms cubic-bezier(0.2,0.8,0.2,1)` : "none";
    el.style.transform = x ? `translate3d(${x}px,0,0)` : "";
    el.style.opacity = x ? String(1 - Math.min(Math.abs(x) / width, 1) * fade) : "";
    el.style.willChange = x ? "transform" : "";
  }
}
