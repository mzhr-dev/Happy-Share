import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  if (await getCurrentUser()) redirect("/groups");
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-6">
      <Logo className="text-lg" />
      <section className="flex flex-1 flex-col justify-center py-12">
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Shared money,
          <br />
          <span className="text-emerald-700">clear hisaab.</span>
        </h1>
        <p className="mt-4 max-w-md text-lg text-stone-600">
          For hostel rooms, student groups, trips and small business partners. Add what each person spent and
          Hisaab works out who owes whom, in the fewest payments.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/signup" className="btn-primary px-6 py-3 text-base">Create free account</Link>
          <Link href="/login" className="btn-secondary px-6 py-3 text-base">Log in</Link>
        </div>

        <div className="card mt-12 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Example · Room 12</div>
          <ul className="mt-3 space-y-2 text-[15px]">
            <li className="flex justify-between"><span>🍛 Groceries, paid by Ali</span><span className="num">Rs 3,000</span></li>
            <li className="flex justify-between"><span>☕ Tea & snacks, paid by Bilal</span><span className="num">Rs 600</span></li>
          </ul>
          <div className="mt-4 border-t border-dashed border-stone-200 pt-4 text-[15px]">
            <div className="mb-2 font-semibold">To settle up:</div>
            <div className="flex justify-between"><span>Chand → Ali</span><span className="num font-semibold text-emerald-700">Rs 1,200</span></div>
            <div className="flex justify-between"><span>Bilal → Ali</span><span className="num font-semibold text-emerald-700">Rs 600</span></div>
          </div>
        </div>
      </section>
    </main>
  );
}
