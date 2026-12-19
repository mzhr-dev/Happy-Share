import Link from "next/link";
import { formatMoney } from "@/lib/money";

const AVATAR_COLORS = [
  "bg-credit-100 text-credit-800",
  "bg-amber-100 text-amber-800",
  "bg-sky-100 text-sky-800",
  "bg-debit-100 text-debit-800",
  "bg-violet-100 text-violet-800",
  "bg-lime-100 text-lime-800",
  "bg-orange-100 text-orange-800",
  "bg-teal-100 text-teal-800",
];

export function Avatar({ name, id, size = "md" }: { name: string; id: string; size?: "sm" | "md" | "lg" }) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const sz = size === "sm" ? "h-7 w-7 text-[11px]" : size === "lg" ? "h-12 w-12 text-base" : "h-9 w-9 text-sm";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sz} ${AVATAR_COLORS[h % AVATAR_COLORS.length]}`}>
      {initials || "?"}
    </span>
  );
}

/** Green when someone is owed, red when they owe, grey when even. */
export function Balance({ amount, currency, className = "" }: { amount: number; currency: string; className?: string }) {
  const color = amount > 0 ? "text-credit-700" : amount < 0 ? "text-debit-700" : "text-slate-500";
  return <span className={`num font-semibold ${color} ${className}`}>{formatMoney(amount, currency, { signed: true })}</span>;
}

export function balanceLabel(amount: number) {
  return amount > 0 ? "gets back" : amount < 0 ? "owes" : "settled up";
}

export function PageHeader({
  title,
  back,
  right,
  subtitle,
}: {
  title: string;
  back?: string;
  right?: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
        {back && (
          <Link href={back} aria-label="Back" className="-ml-2 rounded-full p-2 text-slate-600 hover:bg-slate-200/60">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
          {subtitle && <div className="truncate text-xs text-slate-500">{subtitle}</div>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 text-4xl">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

/** A small red khata (ledger book): cloth cover, ruled page edge. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-[family-name:var(--font-display-face)] font-extrabold tracking-tight text-ink ${className}`}>
      <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true">
        {/* pages peeking out, cloth cover, spine, and the cover's paper label */}
        <rect x="3" y="2" width="20" height="27" rx="2" fill="#fbfcfb" stroke="#c7d3e0" />
        <rect x="1" y="1" width="20" height="27" rx="2.5" fill="#a3221b" />
        <rect x="1" y="1" width="4" height="27" rx="1.5" fill="#851a15" />
        <rect x="8" y="8" width="10" height="7" rx="1" fill="#fbfcfb" />
        <path d="M10 11.5h6" stroke="#1f2a44" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      Hisaab
    </span>
  );
}

/** Grey placeholder blocks shown while a page loads (see the loading.tsx files). */
export function Skeleton({ variant = "page" }: { variant?: "page" | "group" | "list" }) {
  const bar = "animate-pulse rounded-md bg-slate-200/80";
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sticky top-0 z-20 border-b border-slate-200/70 bg-paper/90">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3.5">
          <div className={`${bar} h-6 w-6 rounded-full`} />
          <div className="flex-1 space-y-1.5">
            <div className={`${bar} h-4 w-40`} />
            <div className={`${bar} h-3 w-24`} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {variant === "group" && <div className="h-32 animate-pulse rounded-[18px] bg-slate-300/70" />}
        {variant !== "page" && <div className={`${bar} h-10 w-full rounded-xl`} />}
        <div className="card divide-y divide-slate-100">
          {Array.from({ length: variant === "page" ? 3 : 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3.5">
              <div className={`${bar} h-9 w-9 rounded-full`} />
              <div className="flex-1 space-y-1.5">
                <div className={`${bar} h-3.5 w-2/3`} />
                <div className={`${bar} h-3 w-1/3`} />
              </div>
              <div className={`${bar} h-4 w-14`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
