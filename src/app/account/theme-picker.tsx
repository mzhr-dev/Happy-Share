"use client";

import { useEffect, useState } from "react";

type Choice = "system" | "light" | "dark";
const OPTIONS: { value: Choice; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Light / dark choice, saved on this device. */
export function ThemePicker() {
  const [choice, setChoice] = useState<Choice>("system");
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    setChoice(saved === "light" || saved === "dark" ? saved : "system");
  }, []);

  function pick(c: Choice) {
    setChoice(c);
    if (c === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", c);
    (window as unknown as { __applyTheme?: () => void }).__applyTheme?.();
  }

  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-full bg-slate-100 p-1 text-sm font-semibold">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          onClick={() => pick(o.value)}
          className={`rounded-full px-2 py-2 transition ${choice === o.value ? "bg-sheet text-ink shadow-sm dark:bg-slate-300" : "text-slate-600 hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
