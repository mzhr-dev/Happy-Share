import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

// A page from the room's khata: what was bought, who paid, and how it settles.
const ENTRIES = [
  { day: "2 Dec", what: "Groceries", who: "Ali", amount: "3,000" },
  { day: "5 Dec", what: "Electricity bill", who: "Bilal", amount: "2,400" },
  { day: "9 Dec", what: "Tea & snacks", who: "Ali", amount: "600" },
];

export default async function Home() {
  if (await getCurrentUser()) redirect("/groups");
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-8">
      <Logo className="text-xl" />
      <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1fr_420px] lg:gap-16">
        <section>
          <h1 className="text-[44px] font-extrabold leading-[1.02] sm:text-[64px]">
            Room ka hisaab,
            <br />
            saaf saaf.
          </h1>
          <p className="mt-5 max-w-[34ch] text-[19px] leading-relaxed text-slate-700">
            Write down what each person spends. Hisaab keeps the khata for your hostel room, trip or shop, and tells everyone
            who pays whom.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn-primary px-6 py-3.5 text-[17px]">Start a khata, free</Link>
            <Link href="/login" className="btn-secondary px-6 py-3.5 text-[17px]">Log in</Link>
          </div>
          <p className="mt-6 max-w-[40ch] text-[15px] text-slate-600">
            Splits rent, bills and groceries, keeps a shared fund, and adds monthly bills on its own.
          </p>
        </section>

        {/* The khata page */}
        <figure aria-label="Example: Room 12's khata for December" className="relative">
          <div className="relative overflow-hidden rounded-[6px] border border-rule bg-sheet shadow-[6px_6px_0_0_#a3221b]">
            <div className="flex items-baseline justify-between border-b-2 border-ink px-5 pb-2 pt-4">
              <span className="font-[family-name:var(--font-display-face)] text-lg font-extrabold">Room 12</span>
              <span className="text-sm text-slate-600">December</span>
            </div>
            <table className="margin-rule w-full text-[15px]">
              <thead>
                <tr className="border-b border-rule text-left text-[13px] text-slate-600">
                  <th className="w-14 py-2 pl-3 font-normal">Date</th>
                  <th className="py-2 pl-4 font-normal">For, paid by</th>
                  <th className="py-2 pr-5 text-right font-normal">Rs</th>
                </tr>
              </thead>
              <tbody>
                {ENTRIES.map((e) => (
                  <tr key={e.what} className="border-b border-rule">
                    <td className="py-2.5 pl-3 text-[13px] text-slate-600">{e.day}</td>
                    <td className="py-2.5 pl-4">
                      {e.what}, <span className="text-slate-600">{e.who}</span>
                    </td>
                    <td className="num py-2.5 pr-5 text-right">{e.amount}</td>
                  </tr>
                ))}
                <tr className="border-b-2 border-ink">
                  <td />
                  <td className="py-2.5 pl-4 font-bold">Each of 3 pays</td>
                  <td className="num py-2.5 pr-5 text-right font-bold">2,000</td>
                </tr>
                <tr>
                  <td />
                  <td className="pb-1 pl-4 pt-3 text-[13px] text-slate-600" colSpan={2}>To settle</td>
                </tr>
                <tr>
                  <td />
                  <td className="py-1 pl-4">Chand pays Ali</td>
                  <td className="num py-1 pr-5 text-right font-bold text-debit-700">1,600</td>
                </tr>
                <tr>
                  <td />
                  <td className="pb-20 pl-4 pt-1 align-top">Chand pays Bilal</td>
                  <td className="num pb-20 pr-5 pt-1 text-right align-top font-bold text-debit-700">400</td>
                </tr>
              </tbody>
            </table>
          </div>
          <span
            aria-hidden="true"
            className="stamp-in absolute bottom-4 right-5 rounded-md border-[3px] border-debit-700 bg-sheet/80 px-3 py-1 font-[family-name:var(--font-display-face)] text-xl font-extrabold text-debit-700"
          >
            2 payments, done
          </span>
        </figure>
      </div>
    </main>
  );
}
