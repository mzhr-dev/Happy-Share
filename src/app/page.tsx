import Link from "next/link";
import { redirect } from "next/navigation";
import { Receipt } from "@/components/receipt";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

// What a real expense looks like in Hisaab: one shop receipt, split three ways.
const SAMPLE = {
  groupName: "Room 12, Iqbal Hall",
  number: "A7F3Q2",
  icon: "🍛",
  description: "Groceries",
  category: "Food & groceries",
  date: new Date("2026-12-02T12:00:00Z"),
  amount: 300000,
  currency: "PKR",
  payers: [{ name: "Ali", amount: 300000 }],
  shares: [
    { name: "Ali", amount: 100000 },
    { name: "Bilal", amount: 100000 },
    { name: "Chand", amount: 100000 },
  ],
  splitLabel: "Split equally between 3",
  footnote: "Bilal and Chand owe Ali Rs 1,000 each",
};

export default async function Home() {
  if (await getCurrentUser()) redirect("/groups");
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo className="text-xl" />
        <Link href="/login" className="rounded-full px-4 py-2 text-[15px] font-semibold text-ink transition hover:bg-slate-100">
          Log in
        </Link>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-8 sm:px-8 lg:min-h-[calc(100dvh-84px)] lg:grid-cols-[1fr_400px] lg:gap-20 lg:pb-24 lg:pt-0">
        <section>
          <h1 className="text-[46px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[68px]">
            Room ka hisaab,
            <br />
            saaf saaf.
          </h1>
          <p className="mt-6 max-w-[36ch] text-[19px] leading-relaxed text-slate-600">
            Add what each person spends. Hisaab splits it, keeps every receipt, and tells everyone who pays whom.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn-primary px-7 py-4 text-[17px]">Start for free</Link>
            <Link href="/login" className="btn-secondary px-7 py-4 text-[17px]">I have an account</Link>
          </div>
          <ul className="mt-12 grid max-w-lg gap-4 text-[15px] text-slate-600 sm:grid-cols-3">
            <li><span className="block font-semibold text-ink">Hostels and flats</span>Rent, bijli, groceries</li>
            <li><span className="block font-semibold text-ink">Trips</span>Fuel, hotels, food</li>
            <li><span className="block font-semibold text-ink">Small shops</span>Stock and supplies</li>
          </ul>
        </section>

        <figure className="mx-auto w-full max-w-[380px] rounded-[32px] bg-slate-100 p-5 sm:p-7">
          <Receipt r={SAMPLE} />
        </figure>
      </main>
    </div>
  );
}
