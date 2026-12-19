"use client";

import { useClerk } from "@clerk/nextjs";
import { useActionState, useEffect } from "react";
import { deleteAccount } from "@/app/actions/account";
import { FormError, SubmitButton } from "@/components/form-bits";

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, undefined);
  const { signOut } = useClerk();
  useEffect(() => {
    if (state?.ok) signOut({ redirectUrl: "/?deleted=1" });
  }, [state, signOut]);

  return (
    <form action={action} className="space-y-3">
      <label className="label" htmlFor="confirm">Type DELETE to confirm</label>
      <input id="confirm" name="confirm" className="field" autoComplete="off" autoCapitalize="characters" required />
      <FormError error={state?.error} />
      <SubmitButton className="btn-danger w-full" pendingText="Deleting…">Delete my account</SubmitButton>
    </form>
  );
}
