import { notFound } from "next/navigation";
import { ReminderCard, reminderText, type ReminderData } from "@/components/reminder-card";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { letterFont } from "@/lib/letter-font";
import { loanBalance } from "@/lib/loans";
import { ReminderActions } from "./actions";

export const metadata = { title: "Reminder" };

const SHOW = 4; // entries listed on the letter

export default async function ReminderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const person = await db.loanPerson.findFirst({
    where: { id, ownerId: user.id },
    include: { entries: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] } },
  });
  if (!person) notFound();
  const balance = loanBalance(person.entries);

  const r: ReminderData = {
    to: person.name,
    from: user.name,
    balance,
    currency: person.currency,
    date: new Date(),
    entries: person.entries.slice(0, SHOW).map((e) => ({ id: e.id, type: e.type, amount: e.amount, note: e.note, date: e.date })),
    more: Math.max(0, person.entries.length - SHOW),
  };
  const first = person.name.split(" ")[0];

  return (
    <div className={letterFont.variable}>
      <PageHeader title={balance > 0 ? "Reminder" : "Note"} back={`/loans/${id}`} subtitle={person.name} />
      <main className="mx-auto max-w-md px-4 pb-16 pt-6 sm:px-6">
        {balance === 0 ? (
          <p className="card px-5 py-8 text-center text-[15px] text-slate-600">You and {first} are all settled, so there&apos;s nothing to remind them about.</p>
        ) : (
          <>
            <div className="pop-in">
              <ReminderCard r={r} />
            </div>
            <p className="mb-4 mt-5 text-center text-sm text-slate-500">
              {balance > 0 ? `Send this to ${first} as a picture.` : `Let ${first} know you haven't forgotten.`}
            </p>
            <ReminderActions
              fileName={`${balance > 0 ? "Reminder" : "Note"} for ${first}.png`}
              text={reminderText(r)}
              card={<ReminderCard r={r} />}
              fontClass={letterFont.variable}
            />
          </>
        )}
      </main>
    </div>
  );
}
