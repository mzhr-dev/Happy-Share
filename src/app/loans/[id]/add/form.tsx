"use client";

import { useActionState } from "react";
import { addLoanEntry } from "@/app/actions/loans";
import { FormError, SubmitButton } from "@/components/form-bits";
import { EntryFields } from "../../entry-fields";

export function AddEntryForm({ id, name, currency, initialType }: { id: string; name: string; currency: string; initialType: "gave" | "got" }) {
  const [state, action] = useActionState(addLoanEntry.bind(null, id), undefined);
  return (
    <form action={action} className="card space-y-5 p-5">
      <EntryFields currency={currency} name={name.split(" ")[0]} initialType={initialType} />
      <FormError error={state?.error} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}
