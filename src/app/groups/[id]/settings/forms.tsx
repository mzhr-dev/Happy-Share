"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { addMember, removeMember, renameMember, resetInviteLink, setRole, updateGroup } from "@/app/actions/groups";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SubmitButton } from "@/components/form-bits";
import { Avatar, Balance } from "@/components/ui";
import { KindPicker } from "@/components/kind-picker";
import { GROUP_KINDS } from "@/lib/group-kinds";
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
  /** null: not for this person to see. */
  balance: number | null;
  currency: string;
  isMe: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canSetRole: boolean;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const canManage = canEdit || canRemove || canSetRole;
  const status = member.hasAccount ? "Joined" : "Not joined yet";

  return (
    <li>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <Avatar name={member.name} id={member.id} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium">
            {member.name}
            {isMe && <span className="font-normal text-slate-400"> (you)</span>}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-500">
            {member.role !== "member" && <RoleChip role={member.role} />}
            <span className="truncate">{status}</span>
          </div>
        </div>
        {balance !== null && <Balance amount={balance} currency={currency} className="shrink-0 text-sm" />}
        {canManage && (
          <button
            type="button"
            onClick={() => sheet.current?.showModal()}
            aria-label={`Manage ${member.name}`}
            className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 active:scale-90"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>
        )}
      </div>
      {canManage && (
        <MemberSheet
          ref={sheet}
          groupId={groupId}
          member={member}
          isMe={isMe}
          status={status}
          canEdit={canEdit}
          canRemove={canRemove}
          canSetRole={canSetRole}
        />
      )}
    </li>
  );
}

function RoleChip({ role }: { role: string }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        role === "admin" ? "bg-credit-100 text-credit-800" : "bg-sky-100 text-sky-800"
      }`}
    >
      {roleLabel(role)}
    </span>
  );
}

/** Bottom sheet with everything you can do to one person: role, name, remove. */
function MemberSheet({
  ref,
  groupId,
  member,
  isMe,
  status,
  canEdit,
  canRemove,
  canSetRole,
}: {
  ref: React.RefObject<HTMLDialogElement | null>;
  groupId: string;
  member: { id: string; name: string; role: string; hasAccount: boolean };
  isMe: boolean;
  status: string;
  canEdit: boolean;
  canRemove: boolean;
  canSetRole: boolean;
}) {
  const [role, setLocalRole] = useState(member.role);
  const [roleError, setRoleError] = useState("");
  const [rolePending, startRole] = useTransition();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removing, startRemove] = useTransition();
  const [saved, setSaved] = useState(false);
  const [state, action] = useActionState(async (prev: { error?: string } | undefined, fd: FormData) => {
    const res = await renameMember(groupId, member.id, prev, fd);
    if (!res?.error) {
      setSaved(true);
      haptic();
    }
    return res;
  }, undefined);
  const close = () => ref.current?.close();

  function pickRole(next: string) {
    if (next === role || rolePending) return;
    const before = role;
    setLocalRole(next);
    setRoleError("");
    startRole(async () => {
      const res = await setRole(groupId, member.id, next);
      if (res?.error) {
        setLocalRole(before);
        setRoleError(res.error);
      } else haptic();
    });
  }

  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={() => {
        setConfirmRemove(false);
        setSaved(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="max-h-[85dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <Avatar name={member.name} id={member.id} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold">
              {member.name}
              {isMe && <span className="font-normal text-slate-400"> (you)</span>}
            </p>
            <p className="text-sm text-slate-500">{status}</p>
          </div>
        </div>

        {canSetRole && (
          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold text-slate-500">Role</legend>
            <div className="space-y-2" role="radiogroup">
              {[...ROLES].reverse().map((r) => {
                const locked = r.key === "admin" && !member.hasAccount;
                const on = role === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={locked || rolePending}
                    onClick={() => pickRole(r.key)}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                      on ? "border-credit-600 bg-credit-50" : "border-rule hover:bg-slate-50"
                    } ${locked ? "opacity-50" : ""}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{r.label}</span>
                      <span className="block text-[13px] leading-snug text-slate-500">
                        {locked ? "Available once they join with the invite link" : r.hint}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-credit-700 bg-credit-700" : "border-slate-300"}`}
                    >
                      {on && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
            {!member.hasAccount && role === "manager" && (
              <p className="mt-2 text-[13px] text-slate-500">They become a manager as soon as they join.</p>
            )}
            {roleError && <p role="alert" className="mt-2 rounded-xl bg-debit-50 px-3.5 py-2.5 text-sm text-debit-800">{roleError}</p>}
          </fieldset>
        )}

        {canEdit && (
          <form action={action} className="mt-6">
            <label className="mb-2 block text-sm font-semibold text-slate-500" htmlFor={`name-${member.id}`}>Name</label>
            <div className="flex gap-2">
              <input
                id={`name-${member.id}`}
                name="name"
                defaultValue={member.name}
                className="field flex-1"
                maxLength={60}
                required
                onChange={() => setSaved(false)}
              />
              <SubmitButton className="btn-secondary shrink-0 px-5">{saved ? "Saved ✓" : "Save"}</SubmitButton>
            </div>
            <FormError error={state?.error} />
          </form>
        )}

        {canRemove && (
          <div className="mt-6 border-t border-rule pt-4">
            {confirmRemove ? (
              <div>
                <p className="text-[15px] font-medium">Remove {member.name} from the group?</p>
                <p className="mt-1 text-[13px] text-slate-500">Their past expenses stay so balances remain correct.</p>
                {removeError && <p role="alert" className="mt-2 rounded-xl bg-debit-50 px-3.5 py-2.5 text-sm text-debit-800">{removeError}</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" className="btn-secondary py-3" onClick={() => setConfirmRemove(false)} disabled={removing}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className="btn bg-debit-700 py-3 text-white hover:bg-debit-800"
                    disabled={removing}
                    onClick={() =>
                      startRemove(async () => {
                        haptic(12);
                        const res = await removeMember(groupId, member.id);
                        if (res?.error) setRemoveError(res.error);
                        else close();
                      })
                    }
                  >
                    {removing ? "Removing…" : "Remove"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRemoveError("");
                  setConfirmRemove(true);
                }}
                className="w-full rounded-xl py-3 text-[15px] font-semibold text-debit-700 transition hover:bg-debit-50"
              >
                Remove from group
              </button>
            )}
          </div>
        )}

        <button type="button" className="btn-primary mt-4 w-full py-3.5" onClick={close}>
          Done
        </button>
      </div>
    </dialog>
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
  membersSeeAll,
  kind,
}: {
  groupId: string;
  name: string;
  currency: string;
  icon: string;
  requireApproval: boolean;
  membersCanAddPeople: boolean;
  membersSeeAll: boolean;
  kind: string;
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
        <span className="label">Group type</span>
        {kind === "office" ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-3 text-[15px]">
            <input type="hidden" name="kind" value="office" />
            🏢 <b>Office</b>. <span className="text-slate-600">It keeps its own ledger, so it can&apos;t become another type of group.</span>
          </p>
        ) : (
          <KindPicker initial={kind} kinds={GROUP_KINDS.filter((k) => k.key !== "office")} />
        )}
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
        <Toggle
          name="membersSeeAll"
          defaultChecked={membersSeeAll}
          title="Members can see everyone's expenses"
          hint="Off: members see only what involves them. Admins and managers always see everything. Salaries stay private either way."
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
