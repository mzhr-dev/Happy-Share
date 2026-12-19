"use client";

import { useActionState, useState } from "react";
import { renameLoanPerson } from "@/app/actions/loans";
import { FormError, SubmitButton } from "@/components/form-bits";

export function RenameForm({ id, name }: { id: string; name: string }) {
  const [state, action] = useActionState(renameLoanPerson.bind(null, id), undefined);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label" htmlFor="rename">Name</label>
        <input id="rename" name="name" className="field" defaultValue={name} maxLength={60} required />
      </div>
      <FormError error={state?.error} />
      <SubmitButton className="btn-secondary w-full">Save name</SubmitButton>
    </form>
  );
}

/** Opens the phone's share sheet with a short message; WhatsApp where sharing isn't available. */
export function ShareReminder({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="mt-1 py-2.5 text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-ink"
      onClick={async () => {
        if (navigator.share) {
          try {
            await navigator.share({ text });
          } catch {
            /* closed the share sheet */
          }
          return;
        }
        const w = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        if (!w) {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }}
    >
      {copied ? "Message copied ✓" : label}
    </button>
  );
}
