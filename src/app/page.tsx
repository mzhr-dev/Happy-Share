import { OnlyInBrowser } from "@/components/get-app";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Receipt } from "@/components/receipt";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

// What a real expense looks like in Paynest: one shop receipt, split three ways.
const SAMPLE = {
  groupName: "Flat 4B",
  number: "A7F3Q2",
  icon: "🛒",
  description: "Groceries",
  category: "Food & groceries",
  date: new Date("2026-12-02T12:00:00Z"),
  amount: 9000,
  currency: "USD",
  payers: [{ name: "Sam", amount: 9000 }],
  shares: [
    { name: "Sam", amount: 3000 },
    { name: "Maya", amount: 3000 },
    { name: "Leo", amount: 3000 },
  ],
  splitLabel: "Split equally between 3",
  footnote: "Maya and Leo owe Sam $30 each",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  if (await getCurrentUser()) redirect("/groups");
  const deleted = (await searchParams).deleted === "1";
  return (
    <div className="min-h-dvh bg-sheet">
      {deleted && (
        <p role="status" className="bg-credit-50 px-5 py-3 text-center text-[15px] text-credit-800">
          Your account was deleted.
        </p>
      )}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo className="text-xl" />
        <Link href="/login" className="rounded-full px-4 py-2 text-[15px] font-semibold text-ink transition hover:bg-slate-100">
          Log in
        </Link>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-8 sm:px-8 lg:min-h-[calc(100dvh-84px)] lg:grid-cols-[1fr_400px] lg:gap-20 lg:pb-24 lg:pt-0">
        <section>
          <h1 className="text-[46px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[68px]">
            Shared costs,
            <br />
            settled simply.
          </h1>
          <p className="mt-6 max-w-[36ch] text-[19px] leading-relaxed text-slate-600">
            Add what each person spends. Paynest splits it, keeps every receipt, and tells everyone who pays whom.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn-primary px-7 py-4 text-[17px]">Start for free</Link>
            <Link href="/login" className="btn-secondary px-7 py-4 text-[17px]">I have an account</Link>
          </div>
          <OnlyInBrowser>
            <Link href="/download" className="mt-5 inline-flex items-center gap-2 text-[15px] font-semibold text-credit-800 hover:underline">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              Get the app for Android or iPhone
            </Link>
          </OnlyInBrowser>
          <ul className="mt-12 grid max-w-lg gap-4 text-[15px] text-slate-600 sm:grid-cols-3">
            <li><span className="block font-semibold text-ink">Flatmates</span>Rent, bills, groceries</li>
            <li><span className="block font-semibold text-ink">Trips</span>Fuel, hotels, food</li>
            <li><span className="block font-semibold text-ink">Small shops</span>Stock and supplies</li>
          </ul>
        </section>

        <figure className="mx-auto w-full max-w-[380px] rounded-[32px] bg-slate-100 p-5 sm:p-7">
          <Receipt r={SAMPLE} />
        </figure>
      </main>
      <footer className="mx-auto flex max-w-6xl gap-5 px-5 pb-8 text-sm text-slate-500 sm:px-8">
        <Link href="/privacy" className="hover:text-ink">Privacy policy</Link>
        <Link href="/delete-account" className="hover:text-ink">Delete your account</Link>
        <Link href="/download" className="ml-auto font-semibold text-credit-800 hover:text-ink">Get the app</Link>
      </footer>
    </div>
  );
}
