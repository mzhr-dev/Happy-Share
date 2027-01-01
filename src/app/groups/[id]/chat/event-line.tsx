"use client";

import Link from "next/link";
import { DecisionChip, RequestButtons } from "@/components/request-buttons";
import { chatTime, EVENT_ICON, type ChatEvent } from "@/lib/chat";
import { useDecision } from "@/lib/use-decision";

/** A change in the group, between the messages: a quiet line, or a card when there's something to do. */
export function EventLine({ e, groupId, onChange }: { e: ChatEvent; groupId: string; onChange: () => void }) {
  if (e.request) return <RequestEvent e={e} r={e.request} groupId={groupId} onChange={onChange} />;
  const body = (
    <>
      <span aria-hidden="true">{EVENT_ICON[e.kind] ?? "•"}</span>{" "}
      <b className="font-semibold text-ink">{e.mine ? "You" : e.actor}</b> {e.text}
      <span className="whitespace-nowrap text-slate-400"> {chatTime(e.createdAt)}{e.path ? " ›" : ""}</span>
    </>
  );
  const cls = "block max-w-[92%] rounded-2xl px-3.5 py-2 text-center text-[13px] leading-snug text-slate-500 [overflow-wrap:anywhere]";
  return (
    <div className="my-2 flex justify-center">
      {e.path ? <Link href={e.path} className={`${cls} border border-rule transition hover:border-slate-400 active:scale-[0.99]`}>{body}</Link> : <p className={cls}>{body}</p>}
    </div>
  );
}

function RequestEvent({ e, r, groupId, onChange }: { e: ChatEvent; r: NonNullable<ChatEvent["request"]>; groupId: string; onChange: () => void }) {
  const { decided, error, decide } = useDecision(groupId, r.id, onChange);
  const status = r.status !== "pending" ? r.status : decided;
  return (
    <div className="my-3 flex justify-center">
      <div className="w-full max-w-sm rounded-2xl border border-rule bg-sheet p-4">
        <p className="text-[14px] leading-snug [overflow-wrap:anywhere]">
          <b className="font-semibold">{e.mine ? "You" : e.actor}</b> {e.text}
          <span className="whitespace-nowrap text-[12px] text-slate-400"> {chatTime(e.createdAt)}</span>
        </p>
        {!status && r.details.map((d, i) => <p key={i} className="mt-0.5 text-[13px] text-slate-500">{d}</p>)}
        {status ? (
          <div role="status" className="mt-2.5"><DecisionChip status={status} by={r.decidedBy} /></div>
        ) : (
          <RequestButtons canDecide={r.canDecide} isMine={r.isMine} error={error} decide={decide} />
        )}
      </div>
    </div>
  );
}
