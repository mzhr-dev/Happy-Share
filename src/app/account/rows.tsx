import Link from "next/link";

/** A titled group of rows, like a phone's settings screen. */
export function RowGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{title}</h2>}
      <div className="card divide-y divide-rule overflow-hidden">{children}</div>
    </section>
  );
}

const ICONS = {
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3M15 8l2 2" /></>,
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  finger: <><path d="M7 11a5 5 0 0110 0v2" /><path d="M12 11v4a6 6 0 01-1 3.5" /><path d="M4 13v-2a8 8 0 0116 0v3" /><path d="M9 21c1-1.5 1.5-3 1.5-5" /></>,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  bell: <><path d="M6 8a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 13 6 8z" /><path d="M10 18.5a2 2 0 004 0" /></>,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />,
} as const;

export function RowIcon({ name, tone = "plain" }: { name: keyof typeof ICONS; tone?: "plain" | "danger" }) {
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone === "danger" ? "bg-debit-50 text-debit-600" : "bg-slate-100 text-slate-600"}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICONS[name]}
      </svg>
    </span>
  );
}

/** A row that opens another page. */
export function LinkRow({ href, icon, title, hint, tone = "plain" }: { href: string; icon: keyof typeof ICONS; title: string; hint?: string; tone?: "plain" | "danger" }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100">
      <RowIcon name={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-medium ${tone === "danger" ? "text-debit-700" : "text-ink"}`}>{title}</span>
        {hint && <span className="block text-[13px] leading-snug text-slate-500">{hint}</span>}
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-400" aria-hidden="true">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </Link>
  );
}

/** A row with a control inside (switch, picker, button). */
export function Row({ icon, children }: { icon: keyof typeof ICONS; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <RowIcon name={icon} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
