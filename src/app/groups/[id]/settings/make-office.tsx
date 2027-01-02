"use client";

import { makeOffice } from "@/app/actions/office";
import { ConfirmButton } from "@/components/confirm-button";

/** A one-way change: the group gets a ledger, staff and pay. */
export function MakeOffice({ groupId, name }: { groupId: string; name: string }) {
  return (
    <div className="card p-5">
      <p className="text-[15px]">Keep a ledger for {name}: income, daily and repeating expenses, and what each person earns.</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>Everything already here stays. Each person&apos;s part of old expenses comes off their pay.</li>
        <li>Repeating bills carry on, paid by the office instead of split.</li>
        <li>What staff add waits for an admin or manager to approve.</li>
        <li>An office can&apos;t be changed back into a normal group.</li>
      </ul>
      <ConfirmButton action={makeOffice.bind(null, groupId)} message={`Turn "${name}" into an office? You can't change it back.`} confirmLabel="Turn into an office" tone="normal" className="btn-secondary mt-4 w-full">
        🏢 Turn into an office
      </ConfirmButton>
    </div>
  );
}
