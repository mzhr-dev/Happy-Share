"use client";

import { useActionState, useState, useTransition } from "react";
import { addMember, removeMember, renameMember, resetInviteLink, setRole, updateGroup } from "@/app/actions/groups";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SubmitButton } from "@/components/form-bits";
import { Avatar, Balance } from "@/components/ui";
import { IconPicker } from "@/components/icon-picker";
import { CURRENCIES } from "@/lib/money";
import { ROLES, roleLabel } from "@/lib/roles";
import { haptic } from "@/lib/haptics";

export function InviteBox({ groupId, url, groupName, canReset }: { groupId: string; url: string; groupName: string; canReset: boolean }) {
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
      {canReset && (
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
  canSetRole,
}: {
  groupId: string;
  member: { id: string; name: string; role: string; hasAccount: boolean };
  balance: number;
  currency: string;
  isMe: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canSetRole: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [rolePending, startRole] = useTransition();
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
              <span className="mr-auto flex items-center gap-1.5 whitespace-nowrap">
                {member.role !== "member" && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${member.role === "admin" ? "bg-credit-100 text-credit-800" : "bg-sky-100 text-sky-800"}`}>
                    {roleLabel(member.role)}
                  </span>
                )}
                {member.hasAccount ? "Joined" : "Not joined yet"}
              </span>
              <span className="flex flex-wrap items-center gap-1">
              {canSetRole && (
                <select
                  aria-label={`Role for ${member.name}`}
                  value={member.role}
                  disabled={rolePending}
                  onChange={(e) => {
                    const role = e.target.value;
                    setRoleError("");
                    startRole(async () => {
                      const res = await setRole(groupId, member.id, role);
                      if (res?.error) setRoleError(res.error);
                      else haptic();
                    });
                  }}
                  className="w-[7rem] rounded-lg border border-slate-300 bg-sheet py-1.5 pl-2 pr-1 text-sm font-medium text-ink"
                >
                  {ROLES.map((r) => (
                    <option key={r.key} value={r.key} disabled={r.key === "admin" && !member.hasAccount}>
                      {r.key === "admin" && !member.hasAccount ? "Admin (after joining)" : r.label}
                    </option>
                  ))}
                </select>
              )}
              {canEdit && (
                <button type="button" className="rounded-lg px-2 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100" onClick={() => setEditing(true)}>
                  Rename
                </button>
              )}
              {canRemove && (
                <ConfirmButton
                  action={removeMember.bind(null, groupId, member.id)}
                  message={`Remove ${member.name} from the group?`}
                  className="rounded-lg px-2 py-2 text-sm font-medium text-debit-600 hover:bg-debit-50"
                >
                  Remove
                </ConfirmButton>
              )}
              </span>
            </div>
            {canSetRole && !member.hasAccount && member.role === "manager" && (
              <p className="mt-1 text-xs text-slate-500">They become a manager as soon as they join with the invite link.</p>
            )}
            {roleError && <p role="alert" className="mt-1 text-xs text-debit-700">{roleError}</p>}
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

export function GroupSettingsForm({
  groupId,
  name,
  currency,
  icon,
  requireApproval,
  membersCanAddPeople,
}: {
  groupId: string;
  name: string;
  currency: string;
  icon: string;
  requireApproval: boolean;
  membersCanAddPeople: boolean;
}) {
  const [state, action] = useActionState(updateGroup.bind(null, groupId), undefined);
  const [typed, setTyped] = useState(name);
  return (
    <form action={action} className="card space-y-5 p-4 sm:p-5">
      <div>
        <span className="label">Icon</span>
        <IconPicker initial={icon} letter={typed} />
      </div>
      <div>
        <label className="label" htmlFor="gname">Group name</label>
        <input id="gname" name="name" className="field" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={60} required />
      </div>
      <div>
        <label className="label" htmlFor="gcur">Currency</label>
        <select id="gcur" name="currency" className="field" defaultValue={currency}>
          {Object.entries(CURRENCIES).map(([code, c]) => <option key={code} value={code}>{c.label}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">Changing the currency only changes the symbol shown. Amounts are not converted.</p>
      </div>
      <fieldset className="space-y-1 border-t border-rule pt-4">
        <legend className="label">Permissions</legend>
        <Toggle
          name="requireApproval"
          defaultChecked={requireApproval}
          title="Members' changes need approval"
          hint="When a member adds, edits or deletes an expense or payment, an admin or manager approves it first."
        />
        <Toggle
          name="membersCanAddPeople"
          defaultChecked={membersCanAddPeople}
          title="Members can add and invite people"
          hint="Turn off so only admins and managers can add people or see the invite link."
        />
      </fieldset>
      <FormError error={state?.error} />
      {state && !state.error && <p className="text-sm font-medium text-credit-700">Saved ✓</p>}
      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}

/** A switch that looks like a phone's settings toggle. */
function Toggle({ name, defaultChecked, title, hint }: { name: string; defaultChecked: boolean; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-ink">{title}</span>
        <span className="block text-[13px] leading-snug text-slate-500">{hint}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" onChange={() => haptic()} />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-credit-700 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-credit-700"
      />
    </label>
  );
}
