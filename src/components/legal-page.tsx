import Link from "next/link";
import { HistoryBack } from "./history-back";
import { Logo } from "./ui";

/** Plain reading layout for the privacy policy and the delete-account page (no login needed). */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-sheet">
      <header className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-5">
        <HistoryBack />
        <Link href="/" aria-label="Paynest home"><Logo className="text-lg" /></Link>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-4">
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight">{title}</h1>
        {updated && <p className="mt-2 text-sm text-slate-500">Last updated {updated}</p>}
        <div className="legal mt-8 space-y-4 text-[16px] leading-relaxed text-slate-700">{children}</div>
      </main>
    </div>
  );
}
