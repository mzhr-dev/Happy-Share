import Link from "next/link";
import { deleteLoanEntry, deleteLoanPerson } from "@/app/actions/loans";
import { ConfirmButton } from "@/components/confirm-button";
import { SwipeRow } from "@/components/swipe-row";
import { Avatar, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loanBalance, loanStatus } from "@/lib/loans";
import { formatMoney } from "@/lib/money";
import { notFound } from "next/navigation";
import { RenameForm } from "./client";

async function load(id: string) {
  const user = await requireUser();
  const person = await db.loanPerson.findFirst({
    where: { id, ownerId: user.id },
    include: { entries: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] } },
  });
  if (!person) notFound();
  return person;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await load((await params).id)).name };
}

const dayThisYear = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const dayOtherYear = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (d: Date) => (d.getUTCFullYear() === new Date().getUTCFullYear() ? dayThisYear : dayOtherYear).format(d);

export default async function LoanPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const person = await load(id);
  const cur = person.currency;
  const balance = loanBalance(person.entries);
  const first = person.name.split(" ")[0];

  // Balance after each entry, newest first (the list is newest first, so work back from today's total).
  let after = balance;
  const rows = person.entries.map((e) => {
    const row = { ...e, after };
    after -= e.type === "gave" ? e.amount : -e.amount;
    return row;
  });


  return (
    <>
      <PageHeader title={person.name} back="/loans" subtitle="Loans" />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-5 sm:px-6">
        <section className={`pop-in rounded-3xl px-5 py-6 text-center ${balance > 0 ? "bg-credit-50" : balance < 0 ? "bg-debit-50" : "bg-slate-100"}`}>
          <div className="flex justify-center"><Avatar name={person.name} id={person.id} size="lg" /></div>
          <div className="mt-3 text-[15px] font-medium text-slate-600">{loanStatus(balance, person.name)}</div>
          <div className={`amount mt-1 text-[40px] font-semibold leading-none ${balance > 0 ? "text-credit-700" : balance < 0 ? "text-debit-700" : "text-slate-400"}`}>
            {formatMoney(Math.abs(balance), cur)}
          </div>
          <div className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-2">
            <Link href={`/loans/${id}/add?type=gave`} className="btn border-2 border-debit-700 bg-sheet py-3 text-debit-800 hover:bg-debit-50">↑ You gave</Link>
            <Link href={`/loans/${id}/add?type=got`} className="btn border-2 border-credit-700 bg-sheet py-3 text-credit-800 hover:bg-credit-50">↓ You got</Link>
          </div>
          {balance !== 0 && (
            <Link href={`/loans/${id}/reminder`} className="mt-1 inline-flex items-center gap-1.5 py-2.5 text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-ink">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
              {balance > 0 ? "Send a reminder" : "Send a note"}
            </Link>
          )}
        </section>

        <section>
          <h2 className="mb-2 section-title">History</h2>
          {rows.length === 0 ? (
            <p className="card px-4 py-6 text-center text-[15px] text-slate-600">Nothing yet. Tap “You gave” or “You got” to add the first amount.</p>
          ) : (
            <ul className="card divide-y divide-slate-100">
              {rows.map((e) => (
                <SwipeRow key={e.id} onDelete={deleteLoanEntry.bind(null, id, e.id)}>
                <div className="flex items-center gap-3 px-4 py-3.5">
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
                      e.type === "gave" ? "bg-debit-100 text-debit-800" : "bg-credit-100 text-credit-800"
                    }`}
                  >
                    {e.type === "gave" ? "↑" : "↓"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{e.note || (e.type === "gave" ? `You gave ${first}` : `You got from ${first}`)}</div>
                    <div className="truncate text-[13px] text-slate-500">
                      {day(e.date)} · {e.after > 0 ? `${first} owes ${formatMoney(e.after, cur)}` : e.after < 0 ? `you owe ${formatMoney(-e.after, cur)}` : "settled"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`num font-semibold ${e.type === "gave" ? "text-debit-700" : "text-credit-700"}`}>{formatMoney(e.amount, cur)}</div>
                    <div className="text-[11px] text-slate-500">{e.type === "gave" ? "gave" : "got"}</div>
                  </div>
                  <ConfirmButton
                    action={deleteLoanEntry.bind(null, id, e.id)}
                    message="Delete this amount? The total will change back."
                    confirmLabel="Delete"
                    className="-m-1 rounded-lg p-2.5 text-slate-400 hover:bg-debit-50 hover:text-debit-700"
                    label="Delete amount"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
                  </ConfirmButton>
                </div>
                </SwipeRow>
              ))}
            </ul>
          )}
        </section>

        <details className="card group px-5 py-4">
          <summary className="disclosure -my-2 cursor-pointer py-2 text-sm font-semibold text-slate-600">Edit {person.name}</summary>
          <div className="mt-4 space-y-5">
            <RenameForm id={id} name={person.name} />
            <div className="border-t border-rule pt-4">
              <p className="mb-3 text-sm text-slate-600">Removes {person.name} and all of their history. This can&apos;t be undone.</p>
              <ConfirmButton
                action={deleteLoanPerson.bind(null, id)}
                message={`Delete ${person.name} and all of their history?`}
                confirmLabel="Delete"
                className="btn-danger w-full"
              >
                Delete {person.name}
              </ConfirmButton>
            </div>
          </div>
        </details>
      </main>
    </>
  );
}
