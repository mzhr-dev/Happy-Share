"use client";

import { useActionState, useState } from "react";
import { joinGroup } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";
import { Avatar } from "@/components/ui";

export function JoinForm({ code, userName, unclaimed }: { code: string; userName: string; unclaimed: { id: string; name: string }[] }) {
  const [state, action] = useActionState(joinGroup.bind(null, code), undefined);
  // Pre-select a name that matches the user's own name.
  const match = unclaimed.find((m) => m.name.trim().toLowerCase() === userName.trim().toLowerCase());
  const [claim, setClaim] = useState(match?.id ?? "");
  return (
    <form action={action} className="card space-y-4 p-5">
      <input type="hidden" name="claim" value={claim} />
      {unclaimed.length > 0 && (
        <div>
          <div className="label">Are you already in this list?</div>
          <p className="-mt-1 mb-2 text-xs text-stone-500">Pick your name so the expenses already added for you become yours.</p>
          <div className="space-y-2">
            {unclaimed.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setClaim(m.id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${claim === m.id ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/20" : "border-stone-200 hover:bg-stone-50"}`}
              >
                <Avatar name={m.name} id={m.id} size="sm" />
                <span className="flex-1">I am {m.name}</span>
                {claim === m.id && <span className="text-emerald-700">✓</span>}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setClaim("")}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${claim === "" ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600/20" : "border-stone-200 hover:bg-stone-50"}`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-100 text-sm">+</span>
              <span className="flex-1">I&apos;m new, join as {userName}</span>
              {claim === "" && <span className="text-emerald-700">✓</span>}
            </button>
          </div>
        </div>
      )}
      <FormError error={state?.error} />
      <SubmitButton pendingText="Joining…">Join group</SubmitButton>
    </form>
  );
}
