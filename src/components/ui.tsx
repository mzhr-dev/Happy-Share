import Link from "next/link";
import { SwipeBack } from "./swipe-back";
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

/** The round back arrow at the top left of inner pages. */
export function BackButton({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      data-back
      aria-label={label}
      className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rule bg-sheet text-ink shadow-[0_1px_2px_rgb(15_36_18/0.06)] transition hover:bg-slate-100 active:scale-90"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </Link>
  );
}

export function PageHeader({
  title,
  back,
  right,
  subtitle,
  wide = false,
}: {
  title: string;
  back?: string;
  right?: React.ReactNode;
  subtitle?: React.ReactNode;
  wide?: boolean; // pages with a two-column desktop layout
}) {
  return (
    <header data-slide className="sticky top-0 z-20 border-b border-rule bg-sheet/85 backdrop-blur-md">
      <div className={`mx-auto flex items-center gap-3 px-4 py-3 sm:px-6 ${wide ? "max-w-6xl" : "max-w-2xl"}`}>
        {back && (
          <>
            <BackButton href={back} />
            <SwipeBack href={back} />
          </>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
          {subtitle && <div className="truncate text-xs text-slate-500">{subtitle}</div>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-3xl">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

/** The Paynest mark: a coin resting in a nest, in green (no box behind it). */
export function Logo({ className = "", wordClassName = "" }: { className?: string; wordClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight text-ink ${className}`}>
      <svg width="32" height="22" viewBox="7 16 50 34" aria-hidden="true" className="shrink-0 text-credit-700 dark:text-credit-600">
        <g transform="translate(0 -4)">
          <path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="32" cy="32.5" r="8.5" fill="currentColor" />
        </g>
      </svg>
      <span className={wordClassName}>Paynest</span>
    </span>
  );
}

/** Grey placeholder blocks shown while a page loads (see the loading.tsx files). */
export function Skeleton({ variant = "page" }: { variant?: "page" | "group" | "list" }) {
  const bar = "animate-pulse rounded-md bg-slate-200/80";
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sticky top-0 z-20 border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3.5">
          <div className={`${bar} h-6 w-6 rounded-full`} />
          <div className="flex-1 space-y-1.5">
            <div className={`${bar} h-4 w-40`} />
            <div className={`${bar} h-3 w-24`} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {variant === "group" && <div className="h-36 animate-pulse rounded-3xl bg-slate-200/80" />}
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
