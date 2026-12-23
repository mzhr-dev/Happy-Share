"use client";

import { useActionState, useEffect, useState } from "react";
import { addSampleGroups } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";
import { currencyForLocale } from "@/lib/money";

/** Adds two sample groups in the currency of the person's country. */
export function SampleDataButton({ className = "btn-secondary w-full", label = "Add sample groups" }: { className?: string; label?: string }) {
  const [state, action] = useActionState(addSampleGroups, undefined);
  const [currency, setCurrency] = useState("USD");
  useEffect(() => setCurrency(currencyForLocale(navigator.language)), []);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="currency" value={currency} />
      <SubmitButton className={className} pendingText="Adding sample groups…">{label}</SubmitButton>
      <FormError error={state?.error} />
    </form>
  );
}
