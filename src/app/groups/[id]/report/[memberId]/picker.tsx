"use client";

import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui";

/** Whose statement: a dropdown of the group's people. */
export function PersonPicker({ value, people, hrefs }: { value: string; people: { id: string; name: string }[]; hrefs: Record<string, string> }) {
  const router = useRouter();
  const current = people.find((p) => p.id === value);
  return (
    <label className="card flex items-center gap-3 px-4 py-3">
      <Avatar name={current?.name ?? "?"} id={value} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-slate-500">Statement for</span>
        <select
          value={value}
          onChange={(e) => router.replace(hrefs[e.target.value]!)}
          className="w-full truncate bg-transparent text-[16px] font-semibold text-ink outline-none"
          aria-label="Whose statement"
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
