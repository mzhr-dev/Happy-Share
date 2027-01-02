"use client";

import { useState } from "react";
import { GROUP_KINDS, type GroupKind } from "@/lib/group-kinds";
import { haptic } from "@/lib/haptics";

/** What the group is for, as three cards. Sends the choice as `kind`. */
export function KindPicker({ initial = "split", onPick, kinds = GROUP_KINDS }: { kinds?: typeof GROUP_KINDS; initial?: string; onPick?: (k: GroupKind) => void }) {
  const [kind, setKind] = useState(initial);
  return (
    <div role="radiogroup" aria-label="Group type" className={`grid gap-2 ${kinds.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      <input type="hidden" name="kind" value={kind} />
      {kinds.map((k) => (
        <button
          key={k.key}
          type="button"
          role="radio"
          aria-checked={kind === k.key}
          onClick={() => {
            haptic();
            setKind(k.key);
            onPick?.(k.key);
          }}
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98] sm:flex-col sm:items-start sm:gap-1.5 ${
            kind === k.key ? "border-credit-700 bg-credit-50 ring-1 ring-credit-700" : "border-rule hover:border-credit-700"
          }`}
        >
          <span className="text-2xl" aria-hidden="true">{k.icon}</span>
          <span>
            <span className="block text-[15px] font-semibold">{k.label}</span>
            <span className="block text-[13px] leading-snug text-slate-500">{k.hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
