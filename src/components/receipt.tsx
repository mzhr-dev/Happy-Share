import { formatMoney } from "@/lib/money";

export type ReceiptData = {
  groupName: string;
  number: string; // short reference shown at the top
  icon: string;
  description: string;
  category: string;
  date: Date;
  amount: number;
  currency: string;
  payers: { name: string; amount: number }[]; // empty = old group fund
  shares: { name: string; amount: number; isMe?: boolean }[];
  splitLabel: string; // "Split equally between 3"
  footnote?: string; // "Added by Sam", "Added by a repeating bill"
};

/**
 * One expense as a paper receipt. With `print`, it slides out of a printer
 * slot the first time it appears (skipped for people who reduce motion).
 */
export function Receipt({ r, print = true }: { r: ReceiptData; print?: boolean }) {
  const m = (n: number) => formatMoney(n, r.currency);
  const paper = (
    <div className="receipt-shadow theme-light">
      <article className="receipt text-[14px] leading-relaxed text-ink" aria-label={`Receipt for ${r.description}`}>
        <header className="text-center">
          <div className="text-[13px] text-slate-500">{r.groupName}</div>
          <div className="text-[12px] text-slate-400">
            {r.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}, no. {r.number}
          </div>
        </header>

        <div className="mt-5 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-credit-50 text-3xl" aria-hidden="true">{r.icon}</span>
          <h2 className="mt-3 font-sans text-xl font-semibold tracking-tight">{r.description}</h2>
          <div className="text-[13px] text-slate-500">{r.category}</div>
        </div>

        <hr className="receipt-rule" />

        <div className="text-[12px] text-slate-500">Paid by</div>
        {r.payers.length === 0 ? (
          <div className="receipt-line"><span>The old group fund</span><span className="leader" /><span>{m(r.amount)}</span></div>
        ) : (
          r.payers.map((p, i) => (
            <div key={i} className="receipt-line"><span className="truncate">{p.name}</span><span className="leader" /><span className="num">{m(p.amount)}</span></div>
          ))
        )}

        <div className="mt-3 text-[12px] text-slate-500">{r.splitLabel}</div>
        {r.shares.map((s, i) => (
          <div key={i} className={`receipt-line ${s.isMe ? "font-semibold" : ""}`}>
            <span className="truncate">{s.name}</span><span className="leader" /><span className="num">{m(s.amount)}</span>
          </div>
        ))}

        <hr className="receipt-rule" />

        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-medium">Total</span>
          <span className="amount font-sans text-[28px] font-semibold">{m(r.amount)}</span>
        </div>

        <hr className="receipt-rule" />
        <footer className="text-balance text-center text-[12px] text-slate-500">
          {r.footnote && <div>{r.footnote}</div>}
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

/** Plain-text version, for sharing on WhatsApp. */
export function receiptText(r: ReceiptData) {
  const m = (n: number) => formatMoney(n, r.currency);
  const lines = [
    `🧾 *${r.description}*: ${m(r.amount)}`,
    `${r.groupName}, ${r.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`,
    "",
    r.payers.length ? `Paid by ${r.payers.map((p) => `${p.name} (${m(p.amount)})`).join(", ")}` : "Paid from the old group fund",
    `${r.splitLabel}:`,
    ...r.shares.map((s) => `• ${s.name}: ${m(s.amount)}`),
  ];
  return lines.join("\n");
}
