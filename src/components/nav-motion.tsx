"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { setNavDir, takeNavDir } from "@/lib/nav-dir";

/**
 * Slides each new page in from the side it came from: from the right when you
 * go deeper, from the left when you go back. Skipped on the first load and
 * for people who turn off animations.
 */
export function NavMotion() {
  const pathname = usePathname();
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Put back anything a swipe moved off screen.
    document.querySelectorAll<HTMLElement>("main, [data-slide]").forEach((el) => {
      el.style.transform = "";
      el.style.transition = "";
      el.style.opacity = "";
      el.style.willChange = "";
    });
    const html = document.documentElement;
    html.dataset.nav = takeNavDir();
    const t = setTimeout(() => delete html.dataset.nav, 450);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (a) setNavDir(a.hasAttribute("data-back") ? "back" : "forward");
    };
    const onPop = () => setNavDir("back");
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  return null;
}
