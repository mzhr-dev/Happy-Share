import { formatMoney } from "@/lib/money";
import { balanceWords, statementDate, type Statement } from "@/lib/statement";

/** One person's statement as a long paper receipt (prints out like an expense receipt). */
export function StatementReceipt({ s, print = true }: { s: Statement; print?: boolean }) {
  const m = (n: number) => formatMoney(n, s.currency);
  const t = s.totals;
  const paper = (
    <div className="receipt-shadow theme-light">
      <article className="receipt text-[14px] leading-relaxed text-ink" aria-label={`Statement for ${s.memberName}`}>
        <header className="text-center">
          <div className="text-[13px] text-slate-500">{s.groupName}</div>
          <div className="text-[12px] text-slate-400">Statement no. {s.number}</div>
        </header>

        <div className="mt-5 text-center">
          <h2 className="font-sans text-xl font-semibold tracking-tight">{s.memberName}</h2>
          <div className="text-[13px] text-slate-500">{s.periodLabel}</div>
        </div>

        <hr className="receipt-rule" />

        {s.lines.length === 0 ? (
          <p className="py-2 text-center text-[13px] text-slate-500">Nothing in this period.</p>
        ) : (
          <ul className="space-y-2">
            {s.hidden > 0 && <li className="text-center text-[12px] text-slate-400">{s.hidden} older lines not shown</li>}
            {s.lines.map((l) => (
              <li key={`${l.kind}-${l.id}`}>
                <div className="receipt-line">
                  <span className="w-[52px] shrink-0 text-[12px] text-slate-500">{statementDate(l.date)}</span>
                  <span className="min-w-0 truncate">
                    {l.kind === "expense" ? l.description : l.kind === "sent" ? `Paid ${l.other}` : `Got from ${l.other}`}
                  </span>
                  <span className="leader" />
                  <span className="num">{m(l.kind === "expense" ? l.share : l.amount)}</span>
                </div>
                <div className="pl-[60px] text-[11px] text-slate-500">
                  {l.kind === "expense"
                    ? `${l.share ? `share of ${m(l.total)}` : `not in the split of ${m(l.total)}`}${l.paid ? ` · paid ${m(l.paid)}` : ""}`
                    : l.note ?? (l.kind === "sent" ? "payment sent" : "payment received")}
                </div>
              </li>
            ))}
          </ul>
        )}

        <hr className="receipt-rule" />

        <Line label="Share of expenses" value={m(t.share)} />
        <Line label="Paid for expenses" value={m(t.paid)} />
        <Line label="Payments sent" value={m(t.sent)} />
        <Line label="Payments received" value={m(t.got)} />
        {s.period !== "all" && <Line label="This period" value={balanceWords(t.net, s.currency)} />}

        <hr className="receipt-rule" />

        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-medium">Balance now</span>
          <span className={`amount font-sans text-[28px] font-semibold ${s.balanceNow > 0 ? "text-credit-700" : s.balanceNow < 0 ? "text-debit-700" : ""}`}>
            {m(Math.abs(s.balanceNow))}
          </span>
        </div>
        <div className="text-right text-[12px] text-slate-500">
          {s.memberName} {s.balanceNow > 0 ? "gets this back" : s.balanceNow < 0 ? "owes this" : "is settled up"}
        </div>

        <hr className="receipt-rule" />
        <footer className="text-balance text-center text-[12px] text-slate-500">
          <div>Printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</div>
          <div className="mt-1 flex items-center justify-center gap-1.5 text-credit-800">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            Kept in Paynest
          </div>
        </footer>
      </article>
    </div>
  );
  if (!print) return paper;
  return (
    <div>
      <div className="printer-slot" aria-hidden="true" />
      <div className="printer-out">{paper}</div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="receipt-line">
      <span>{label}</span>
      <span className="leader" />
      <span className="num">{value}</span>
    </div>
  );
}
