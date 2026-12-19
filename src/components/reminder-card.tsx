import { formatMoney } from "@/lib/money";

export type ReminderData = {
  to: string; // the other person
  from: string; // me
  balance: number; // above zero: they owe me; below zero: I owe them
  currency: string;
  date: Date;
  entries: { id: string; type: string; amount: number; note: string | null; date: Date }[]; // newest first
  more: number; // older entries not listed
};

const longDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const first = (name: string) => name.trim().split(/\s+/)[0] || name;

/** The words of the letter, kept here so the picture and the text message say the same thing. */
export function reminderWords(r: ReminderData) {
  const theyOwe = r.balance > 0;
  return {
    eyebrow: theyOwe ? "A friendly reminder" : "A note of thanks",
    greeting: `Dear ${first(r.to)},`,
    body: theyOwe
      ? "I hope you're keeping well. Just a gentle note about what's still open between us, whenever it's convenient for you."
      : "Thank you for helping me out. Here's what I still owe you, so we both have the same record. I'll pay you back soon.",
    amountLabel: theyOwe ? "Still to settle" : "I still owe you",
    closing: theyOwe ? "No rush at all, and thank you." : "Thanks again for your kindness.",
    signOff: theyOwe ? "Warm wishes," : "With thanks,",
  };
}

export function reminderText(r: ReminderData) {
  const w = reminderWords(r);
  return `${w.greeting}\n\n${w.body}\n\n${w.amountLabel}: ${formatMoney(Math.abs(r.balance), r.currency)}\n\n${w.closing}\n${w.signOff}\n${first(r.from)}`;
}

/** The coin-in-a-nest mark, drawn inside the postage stamp. */
function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(0 -4)">
        <path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="32" cy="32.5" r="8.5" fill="#fff" />
      </g>
    </svg>
  );
}

/**
 * A personal letter on note paper: different from the printed receipt, with a
 * postage stamp, a handwritten-style greeting and a polite sign-off.
 */
export function ReminderCard({ r }: { r: ReminderData }) {
  const w = reminderWords(r);
  const theyOwe = r.balance > 0;
  const m = (v: number) => formatMoney(v, r.currency);
  return (
    <article className="letter theme-light">
      <div className="letter-inner">
        <header className="flex items-start justify-between gap-4">
          <div className="pt-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-credit-800">{w.eyebrow}</p>
            <p className="mt-1 text-[13px] text-slate-500">{longDate.format(r.date)}</p>
          </div>
          <div className="relative shrink-0">
            <div className="stamp">
              <div className="flex h-[58px] w-[48px] flex-col items-center justify-center gap-0.5 bg-credit-700">
                <Mark />
                <span className="text-[7px] font-bold uppercase tracking-[0.18em] text-white/85">paynest</span>
              </div>
            </div>
            <svg className="postmark" width="62" height="62" viewBox="0 0 62 62" aria-hidden="true">
              <circle cx="31" cy="31" r="27" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2.5" />
              <circle cx="31" cy="31" r="20" fill="none" stroke="currentColor" strokeWidth="1" />
              <path d="M4 26q6-4 12 0t12 0 12 0 12 0 8 0M4 36q6-4 12 0t12 0 12 0 12 0 8 0" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </div>
        </header>

        <h2 className="letter-serif mt-6 text-[30px] font-medium italic leading-tight text-ink">{w.greeting}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-700">{w.body}</p>

        <div className="my-6 border-y border-dashed border-slate-300 py-5 text-center">
          <div className="text-[13px] font-medium text-slate-500">{w.amountLabel}</div>
          <div className={`letter-serif amount mt-1 text-[44px] font-semibold leading-none ${theyOwe ? "text-credit-800" : "text-ink"}`}>
            {m(Math.abs(r.balance))}
          </div>
        </div>

        {r.entries.length > 0 && (
          <section>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-500">From my notes</h3>
            <ul className="mt-2 space-y-2">
              {r.entries.map((e) => (
                <li key={e.id} className="flex items-baseline gap-3 text-[14px]">
                  <span className="w-12 shrink-0 text-[12px] text-slate-500">{shortDate.format(e.date)}</span>
                  <span className="min-w-0 flex-1 text-slate-700">
                    {e.type === "gave" ? "I gave you" : "You gave me"}
                    {e.note && <span className="text-slate-500">, {e.note}</span>}
                  </span>
                  <span className="num shrink-0 font-semibold text-ink">{m(e.amount)}</span>
                </li>
              ))}
              {r.more > 0 && <li className="text-[12px] text-slate-500">and {r.more} earlier {r.more === 1 ? "entry" : "entries"}</li>}
            </ul>
          </section>
        )}

        <footer className="mt-7">
          <p className="text-[15px] text-slate-700">{w.closing}</p>
          <p className="mt-3 text-[14px] text-slate-500">{w.signOff}</p>
          <p className="letter-serif text-[26px] font-medium italic leading-tight text-ink">{first(r.from)}</p>
        </footer>
      </div>
    </article>
  );
}
