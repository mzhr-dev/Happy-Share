"use client";

import { useActionState, useState } from "react";
import { addMember, removeMember, renameMember, resetInviteLink, updateGroup } from "@/app/actions/groups";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SubmitButton } from "@/components/form-bits";
import { Avatar, Balance } from "@/components/ui";
import { CURRENCIES } from "@/lib/money";

export function InviteBox({ groupId, url, groupName, isAdmin }: { groupId: string; url: string; groupName: string; isAdmin: boolean }) {
  const [copied, setCopied] = useState(false);
  const message = `Join our group "${groupName}" on Paynest to track shared expenses: ${url}`;
  return (
    <div className="card space-y-3 p-4">
      <p className="text-sm text-slate-600">Anyone with this link can join the group. When they join, they can pick their name if you already added it.</p>
      <div className="flex gap-2">
        <input readOnly value={url} className="field flex-1 bg-slate-50 text-sm" onFocus={(e) => e.target.select()} aria-label="Invite link" />
        <button
          type="button"
          className="btn-secondary shrink-0 text-sm"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25D366] text-white hover:brightness-95">
        Share on WhatsApp
      </a>
      {isAdmin && (
        <ConfirmButton
          action={resetInviteLink.bind(null, groupId)}
          message="Make a new link? The old link will stop working."
          confirmLabel="Make new link"
          tone="normal"
          className="py-2 text-xs font-medium text-slate-500 underline underline-offset-4"
        >
          Reset link (if it was shared with the wrong people)
        </ConfirmButton>
      )}
    </div>
  );
}

export function MemberRow({
  groupId,
  member,
  balance,
  currency,
  isMe,
  canEdit,
  canRemove,
}: {
  groupId: string;
  member: { id: string; name: string; role: string; hasAccount: boolean };
  balance: number;
  currency: string;
  isMe: boolean;
  canEdit: boolean;
  canRemove: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [state, action] = useActionState(async (prev: { error?: string } | undefined, fd: FormData) => {
    const res = await renameMember(groupId, member.id, prev, fd);
    if (!res?.error) setEditing(false);
    return res;
  }, undefined);

  return (
    <li className="px-4 py-3">
      {editing ? (
        <form action={action} className="space-y-2">
          <div className="flex gap-2">
            <input name="name" defaultValue={member.name} className="field flex-1" maxLength={60} required autoFocus aria-label="Name" />
            <SubmitButton className="btn-primary shrink-0">Save</SubmitButton>
            <button type="button" className="btn-secondary shrink-0" onClick={() => setEditing(false)}>Cancel</button>
          </div>
          <FormError error={state?.error} />
        </form>
      ) : (
        <div className="flex items-start gap-3">
          <Avatar name={member.name} id={member.id} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <div className="truncate font-medium">
                {member.name}
                {isMe && <span className="text-slate-400"> (you)</span>}
              </div>
              <Balance amount={balance} currency={currency} className="shrink-0 text-sm" />
            </div>
            <div className="flex flex-wrap items-center gap-x-1 text-xs text-slate-500">
              <span className="mr-auto whitespace-nowrap">
                {member.role === "admin" ? "Admin, " : ""}
                {member.hasAccount ? (member.role === "admin" ? "joined" : "Joined") : member.role === "admin" ? "not joined yet" : "Not joined yet"}
              </span>
              {canEdit && (
                <button type="button" className="rounded-lg px-2.5 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100" onClick={() => setEditing(true)}>
                  Rename
                </button>
              )}
              {canRemove && (
                <ConfirmButton
                  action={removeMember.bind(null, groupId, member.id)}
                  message={`Remove ${member.name} from the group?`}
                  className="rounded-lg px-2.5 py-2 text-sm font-medium text-debit-600 hover:bg-debit-50"
                >
                  Remove
                </ConfirmButton>
              )}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

export function AddMemberForm({ groupId }: { groupId: string }) {
  const [key, setKey] = useState(0);
  const [state, action] = useActionState(async (prev: { error?: string } | undefined, fd: FormData) => {
    const res = await addMember(groupId, prev, fd);
    if (!res?.error) setKey((k) => k + 1); // clear the input
    return res;
  }, undefined);
  return (
    <form action={action} className="space-y-2" key={key}>
      <div className="flex gap-2">
        <input name="name" className="field flex-1" placeholder="Add a person by name" maxLength={60} required aria-label="New person's name" />
        <SubmitButton className="btn-primary shrink-0" pendingText="Adding…">Add</SubmitButton>
      </div>
      <FormError error={state?.error} />
    </form>
  );
}

export function GroupSettingsForm({ groupId, name, currency }: { groupId: string; name: string; currency: string }) {
  const [state, action] = useActionState(updateGroup.bind(null, groupId), undefined);
  return (
    <form action={action} className="card space-y-4 p-4">
      <div>
        <label className="label" htmlFor="gname">Group name</label>
        <input id="gname" name="name" className="field" defaultValue={name} maxLength={60} required />
      </div>
      <div>
        <label className="label" htmlFor="gcur">Currency</label>
        <select id="gcur" name="currency" className="field" defaultValue={currency}>
          {Object.entries(CURRENCIES).map(([code, c]) => <option key={code} value={code}>{c.label}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">Changing the currency only changes the symbol shown. Amounts are not converted.</p>
      </div>
      <FormError error={state?.error} />
      {state && !state.error && <p className="text-sm text-credit-700">Saved ✓</p>}
      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}
