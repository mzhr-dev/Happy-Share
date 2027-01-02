import Link from "next/link";
import { formatMoney, toMajorString } from "@/lib/money";
import { monthLabel } from "@/lib/report";
import type { SharedBook } from "@/lib/salary";
import type { StatementLine } from "@/lib/statement";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const FIRST = 5;

/** What one person has with the others: every expense split between people and every payment, apart from their pay. */
export function SharedExpenses({ b, groupId, memberId, currency, isMe, meId }: { b: SharedBook; groupId: string; memberId: string; currency: string; isMe: boolean; meId: string }) {
  const m = (n: number) => formatMoney(n, currency);
  const who = (id: string, name: string) => (id === meId ? "You" : name);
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
          <div className="text-[15px] text-slate-600">{b.balance < 0 ? (isMe ? "You owe" : "Owes") : b.balance > 0 ? (isMe ? "You get back" : "Gets back") : "Settled up"}</div>
          <div className={`amount mt-1 text-[32px] font-semibold leading-none ${b.balance < 0 ? "text-debit-700" : b.balance > 0 ? "text-credit-700" : "text-ink"}`}>{m(Math.abs(b.balance))}</div>
          <p className="mt-2 text-[13px] text-slate-500">From expenses split between people. It&apos;s kept apart from pay.</p>
          <dl className="mt-4 space-y-2 border-t border-rule pt-4 text-[15px]">
            {sums.map((x) => <div key={x.label} className="flex justify-between gap-3"><dt className="text-slate-600">{x.label}</dt><dd className="num font-semibold">{m(x.value)}</dd></div>)}
          </dl>
        </div>
        {b.transfers.map((t) => (
          <div key={t.from + t.to} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 text-[15px]">
              <span className="font-semibold">{who(t.from, t.fromName)}</span> {t.from === meId ? "pay" : "pays"} <span className="font-semibold">{t.to === meId ? "you" : t.toName}</span>
              <div className="num font-semibold">{m(t.amount)}</div>
            </div>
            <Link href={`/groups/${groupId}/settle?from=${t.from}&to=${t.to}&amount=${toMajorString(t.amount)}`} className="btn-secondary shrink-0 px-3 py-2 text-sm">Mark as paid</Link>
          </div>
        ))}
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
