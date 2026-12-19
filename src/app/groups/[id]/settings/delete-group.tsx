"use client";

import { useActionState } from "react";
import { deleteGroup } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";

export function DeleteGroupForm({ groupId, name }: { groupId: string; name: string }) {
  const [state, action] = useActionState(deleteGroup.bind(null, groupId), undefined);
  return (
    <form action={action} className="card space-y-3 border-debit-200 p-5">
      <p className="text-sm text-slate-600">
        Deletes the group for everyone, with all its expenses, payments and repeating bills. This can&apos;t be undone.
      </p>
      <label className="label" htmlFor="confirm-delete">Type &ldquo;{name}&rdquo; to confirm</label>
      <input id="confirm-delete" name="confirm" className="field" autoComplete="off" required />
      <FormError error={state?.error} />
      <SubmitButton className="btn-danger w-full" pendingText="Deleting…">Delete group</SubmitButton>
    </form>
  );
}
