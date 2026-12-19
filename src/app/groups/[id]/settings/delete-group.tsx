"use client";

import { useActionState, useEffect, useRef } from "react";
import { deleteGroup } from "@/app/actions/groups";
import { FormError, SubmitButton } from "@/components/form-bits";

export function DeleteGroupForm({ groupId, name }: { groupId: string; name: string }) {
  const [state, action] = useActionState(deleteGroup.bind(null, groupId), undefined);
  const input = useRef<HTMLInputElement>(null);
  // Opened from the group menu's "Delete group": jump to the box, ready to type.
  useEffect(() => {
    if (window.location.hash !== "#delete-group") return;
    const t = setTimeout(() => {
      input.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      input.current?.focus({ preventScroll: true });
    }, 100);
    return () => clearTimeout(t);
  }, []);
  return (
    <form action={action} className="card space-y-3 border-debit-200 p-5">
      <p className="text-sm text-slate-600">
        Deletes the group for everyone, with all its expenses, payments and repeating bills. This can&apos;t be undone.
      </p>
      <label className="label" htmlFor="confirm-delete">Type &ldquo;{name}&rdquo; to confirm</label>
      <input id="confirm-delete" name="confirm" className="field" autoComplete="off" required ref={input} />
      <FormError error={state?.error} />
      <SubmitButton className="btn-danger w-full" pendingText="Deleting…">Delete group</SubmitButton>
    </form>
  );
}
