"use client";

import { useActionState } from "react";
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
