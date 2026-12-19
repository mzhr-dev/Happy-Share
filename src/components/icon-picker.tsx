"use client";

import { useState } from "react";

export const GROUP_ICONS = ["🏠", "✈️", "🏖️", "🍽️", "🎉", "💼", "🎓", "🚗", "⚽", "🛒", "❤️", "👪", "🏕️", "🎮", "🐾", "💡"];

/** Pick an emoji for a group, or none (the group's first letter is shown). */
export function IconPicker({ name = "icon", initial = "", letter = "A" }: { name?: string; initial?: string; letter?: string }) {
  const [icon, setIcon] = useState(initial);
  const options = ["", ...GROUP_ICONS];
  return (
    <div>
      <input type="hidden" name={name} value={icon} />
      <div role="radiogroup" aria-label="Group icon" className="grid grid-cols-6 gap-2 min-[400px]:grid-cols-9">
        {options.map((o) => {
          const on = icon === o;
          return (
            <button
              key={o || "none"}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={o ? `Icon ${o}` : "No icon, show the first letter"}
              onClick={() => setIcon(o)}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 text-xl transition active:scale-95 ${
                on ? "border-credit-700 bg-credit-50" : "border-transparent bg-slate-100 hover:border-slate-300"
              }`}
            >
              {o || <span className="text-base font-semibold text-credit-800">{letter.slice(0, 1).toUpperCase() || "A"}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The group's square tile: its emoji, or its first letter. */
export function GroupTile({ name, icon, size = "md" }: { name: string; icon: string; size?: "sm" | "md" }) {
  const sz = size === "sm" ? "h-9 w-9 rounded-xl text-lg" : "h-12 w-12 rounded-2xl text-2xl";
  return (
    <span className={`flex shrink-0 items-center justify-center bg-credit-50 font-semibold text-credit-800 ${sz}`} aria-hidden="true">
      {icon || <span className={size === "sm" ? "text-sm" : "text-lg"}>{name[0]?.toUpperCase()}</span>}
    </span>
  );
}
