import Link from "next/link";
import { formatMoney } from "@/lib/money";

const AVATAR_COLORS = [
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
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
  const color = amount > 0 ? "text-emerald-700" : amount < 0 ? "text-rose-700" : "text-stone-500";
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
    <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-[#f5f3ee]/90 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
        {back && (
          <Link href={back} aria-label="Back" className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200/60">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
          {subtitle && <div className="truncate text-xs text-stone-500">{subtitle}</div>}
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
      {children && <div className="mt-1 text-sm text-stone-500">{children}</div>}
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 7h10M7 12h10M7 17h6" />
        </svg>
      </span>
      Hisaab
    </span>
  );
}
