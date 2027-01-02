import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { monthLabel } from "@/lib/report";
import type { SharedBook } from "@/lib/salary";
import type { StatementLine } from "@/lib/statement";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const FIRST = 5;

/** An admin's side of expenses split between people. Staff see theirs in their pay. */
export function SharedExpenses({ b, groupId, memberId, currency, isMe }: { b: SharedBook; groupId: string; memberId: string; currency: string; isMe: boolean }) {
  const m = (n: number) => formatMoney(n, currency);
  const sums = [
    { label: isMe ? "Your part of expenses" : "Their part of expenses", value: b.totals.share },
    { label: "Paid for shared expenses", value: b.totals.paid },
    { label: "Paid back to others", value: b.totals.sent },
    { label: "Got back from others", value: b.totals.got },
  ].filter((x) => x.value > 0);
  return (
    <section>
      <h2 className="mb-2 section-title">Shared expenses</h2>
      <div className="card divide-y divide-slate-100 overflow-hidden">
        <div className="p-5">
          <p className="text-[15px] text-slate-600">{isMe ? "You're an admin, so what you paid counts as paid by the office." : "An admin's payments count as paid by the office."} Everyone else&apos;s part comes off their own pay.</p>
          <dl className="mt-4 space-y-2 border-t border-rule pt-4 text-[15px]">
            {sums.map((x) => <div key={x.label} className="flex justify-between gap-3"><dt className="text-slate-600">{x.label}</dt><dd className="num font-semibold">{m(x.value)}</dd></div>)}
          </dl>
        </div>
        <Lines lines={b.lines.slice(0, FIRST)} groupId={groupId} m={m} isMe={isMe} />
        {b.lines.length > FIRST && (
          <details className="group">
            <summary className="cursor-pointer list-none px-4 py-3.5 text-center text-sm font-semibold text-credit-700 transition hover:bg-slate-50 group-open:hidden [&::-webkit-details-marker]:hidden">Show all {b.lines.length + b.hidden}</summary>
            <Lines lines={b.lines.slice(FIRST)} groupId={groupId} m={m} isMe={isMe} />
          </details>
        )}
        <Link href={`/groups/${groupId}/report/${memberId}?period=all`} className="block px-4 py-3.5 text-center text-sm font-semibold text-credit-700 transition hover:bg-slate-50">Statement to share</Link>
      </div>
    </section>
  );
}

function Lines({ lines, groupId, m, isMe }: { lines: StatementLine[]; groupId: string; m: (n: number) => string; isMe: boolean }) {
  return (
    <ul className="divide-y divide-slate-100">
      {lines.map((l) => {
        const expense = l.kind === "expense";
        const inner = (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl" aria-hidden="true">{expense ? l.icon : "🤝"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{expense ? l.description : l.kind === "sent" ? `Paid ${l.other}` : `Got from ${l.other}`}</span>
              <span className="block truncate text-[13px] text-slate-500">{day(l.date)}{expense ? `, ${m(l.total)} in all${l.paid ? `, ${isMe ? "you" : "they"} paid ${l.paid === l.total ? "it" : m(l.paid)}` : ""}` : l.note ? `: ${l.note}` : ""}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="num block text-[15px] font-semibold">{m(expense ? l.share : l.amount)}</span>
              {expense && <span className="block text-[12px] text-slate-500">{isMe ? "your part" : "their part"}</span>}
            </span>
          </>
        );
        const cls = "flex items-center gap-3 px-4 py-3";
        return <li key={l.kind + l.id}>{expense ? <Link href={`/groups/${groupId}/expenses/${l.id}`} className={`${cls} transition hover:bg-slate-50 active:bg-slate-100`}>{inner}</Link> : <div className={cls}>{inner}</div>}</li>;
      })}
    </ul>
  );
}

/** Under the ledger: where the rest of the book is. */
export function OlderMonth({ id, month }: { id: string; month: string }) {
  return <Link href={`/groups/${id}?month=${month}`} className="btn-secondary w-full">See all of {monthLabel(month)}</Link>;
}
