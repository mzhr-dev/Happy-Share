import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { monthLabel } from "@/lib/report";
import { OlderMonth } from "./shared-book";
import { dayLabel, headline, type Ledger, type LedgerRow } from "@/lib/office";

/** The month at a glance: what came in, where it went, and what's left. */
export function MonthCard({ l }: { l: Ledger }) {
  const t = l.totals!;
  const m = (n: number) => formatMoney(n, l.currency);
  const scale = Math.max(t.income, t.expenses + t.pay, 1);
  const w = (n: number) => `${Math.max(0, (n / scale) * 100)}%`;
  const head = headline(t);
  const short = head.bad;
  return (
    <section className="card p-5 sm:p-6">
      <div className="text-[15px] text-slate-600">{head.label}</div>
      <div className={`amount mt-1 text-[42px] font-semibold leading-none ${short ? "text-debit-700" : "text-ink"}`}>{m(head.amount)}</div>
      <div className="mt-5 flex h-3 gap-[3px] overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Of ${m(scale)}: ${m(t.expenses)} expenses, ${m(t.pay)} staff pay${t.left > 0 ? `, ${m(t.left)} left` : ""}`}>
        {t.expenses > 0 && <span className="bg-slate-600" style={{ width: w(t.expenses) }} />}
        {t.pay > 0 && <span className="bg-credit-300" style={{ width: w(t.pay) }} />}
        {t.left > 0 && <span className="bg-credit-700" style={{ width: w(t.left) }} />}
      </div>
      <dl className="mt-4 space-y-2.5 text-[15px]">
        <Line label="Money in" value={m(t.income)} />
        <Line dot="bg-slate-600" label="Expenses" hint={t.staff ? `staff cover ${m(t.staff)} more` : undefined} value={`− ${m(t.expenses)}`} />
        <Line dot="bg-credit-300" label="Staff pay" hint={t.toPay ? `${m(t.toPay)} still to hand over` : undefined} value={`− ${m(t.pay)}`} />
      </dl>
    </section>
  );
}
function Line({ dot, label, hint, value }: { dot?: string; label: string; hint?: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot ?? "ring-[1.5px] ring-inset ring-slate-400"}`} aria-hidden="true" />
      <dt className="flex-1">{label}{hint && <span className="block text-[13px] text-slate-500">{hint}</span>}</dt>
      <dd className="num font-semibold">{value}</dd>
    </div>
  );
}

/** Staff: their own pay, and how it adds up. */
export function MyPayCard({ l, id }: { l: Ledger; id: string }) {
  const s = l.mine!.sheet;
  const unset = s.salary === null && !s.left && l.mine!.percent === null;
  return (
    <Link href={`/groups/${id}/salary/${l.mine!.memberId}?month=${l.month}`} className="card block p-5 transition hover:border-credit-700 sm:p-6">
      <div className="text-[15px] text-slate-600">{s.left < 0 ? "Taken more than earned" : "Still to get"}</div>
      <div className={`amount mt-1 text-[42px] font-semibold leading-none ${s.left < 0 ? "text-debit-700" : "text-ink"}`}>{formatMoney(Math.abs(s.left), l.currency)}</div>
      <div className="mt-3 text-sm font-semibold text-credit-700">{unset ? "Your pay hasn't been set yet" : "See how it adds up"}</div>
    </Link>
  );
}

export function Categories({ l }: { l: Ledger }) {
  if (!l.categories.length) return null;
  const max = Math.max(1, ...l.categories.map((c) => c.amount));
  return (
    <section>
      <h2 className="mb-2 section-title">Where it went</h2>
      <ul className="card space-y-3.5 p-5">
        {l.categories.map((c) => (
          <li key={c.key}>
            <div className="flex justify-between gap-3 text-[15px]">
              <span className="truncate">{c.icon} {c.label}</span>
              <span className="num font-semibold">{formatMoney(c.amount, l.currency)}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-600" style={{ width: `${Math.max(2, (c.amount / max) * 100)}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The book itself, day by day. On wider screens it has an In and an Out column. */
export function LedgerBook({ l, today, id }: { l: Ledger; today: string; id: string }) {
  const m = (n: number) => formatMoney(n, l.currency);
  return (
    <div className="space-y-5">
      {l.days.map((d, i) => (
        <section key={d.day}>
          {d.day.slice(0, 7) !== (l.days[i - 1]?.day.slice(0, 7) ?? l.month) && <h2 className={`mb-3 px-1 section-title ${i ? "pt-4" : ""}`}>{monthLabel(d.day.slice(0, 7))}</h2>}
          <div className="mb-2 flex items-baseline gap-3 px-1 sm:grid sm:gap-0 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem] sm:px-4">
            <h3 className="flex-1 text-sm font-semibold text-slate-600">{dayLabel(d.day, today)}</h3>
            <span className={`num text-right text-[13px] ${d.income ? "text-credit-700" : "text-transparent max-sm:hidden"}`}>{d.income ? `In ${m(d.income)}` : ""}</span>
            <span className="num text-right text-[13px] text-slate-500">{d.expenses ? `Out ${m(d.expenses)}` : ""}</span>
          </div>
          <ul className="card divide-y divide-slate-100 overflow-hidden">
            {d.rows.map((r) => <Row key={r.type + r.id} r={r} m={m} />)}
          </ul>
        </section>
      ))}
      {l.more && <OlderMonth id={id} month={l.more} />}
    </div>
  );
}

function Row({ r, m }: { r: LedgerRow; m: (n: number) => string }) {
  const tone = r.type === "income" ? "text-credit-700" : r.type === "pay" ? "text-slate-500" : "text-ink";
  const body = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem] sm:gap-0">
      <div className="flex min-w-0 items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${r.type === "income" ? "bg-credit-50" : "bg-slate-100"}`} aria-hidden="true">{r.icon}</span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{r.repeating && <span aria-label="Repeats" title="Repeats">🔁 </span>}{r.title}</span>
          <span className="block truncate text-[13px] text-slate-500">{r.sub}</span>
        </span>
      </div>
      <span className={`num text-right text-[15px] font-semibold ${tone} ${r.type === "income" ? "sm:col-start-2" : "sm:col-start-3"}`}>
        {!r.between && <span className="sm:hidden">{r.type === "income" ? "+ " : "− "}</span>}{m(r.amount)}
      </span>
    </div>
  );
  return <li>{r.path ? <Link href={r.path} className="block transition hover:bg-slate-50 active:bg-slate-100">{body}</Link> : body}</li>;
}

/** A new office: what to set up, in the order it pays off. */
export function OfficeStart({ id, l }: { id: string; l: Ledger }) {
  const steps = [
    { href: `/groups/${id}/salary/new`, done: l.staffCount > 0, title: "Add your staff", hint: "Each person's job, and whether they earn a salary, commission or both." },
    { href: `/groups/${id}/expenses/new?repeat=monthly`, done: false, title: "List what repeats", hint: "Rent, internet, cleaning. They're written down by themselves on their day." },
    { href: `/groups/${id}/income/new`, done: false, title: "Write down your first income", hint: "A sale or a client's payment. Commission is worked out for you." },
  ];
  return (
    <section className="card divide-y divide-slate-100">
      <div className="p-5 sm:p-6">
        <h2 className="text-2xl font-semibold tracking-tight">Open your office&apos;s book</h2>
        <p className="mt-1 text-slate-600">Write down what comes in and goes out each day. Paynest keeps everyone&apos;s pay up to date from it.</p>
      </div>
      {steps.map((s) => (
        <Link key={s.href} href={s.href} className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50 sm:px-6">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${s.done ? "bg-credit-100 text-credit-800" : "border-[1.5px] border-slate-300"}`} aria-hidden="true">{s.done ? "✓" : ""}</span>
          <span className="flex-1">
            <span className="block font-semibold">{s.title}</span>
            <span className="text-sm text-slate-500">{s.hint}</span>
          </span>
          <span className="text-slate-400" aria-hidden="true">›</span>
        </Link>
      ))}
    </section>
  );
}
