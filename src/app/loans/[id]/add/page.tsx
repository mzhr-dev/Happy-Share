import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AddEntryForm } from "./form";

export const metadata = { title: "Add amount" };

export default async function AddLoanEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { id } = await params;
  const { type } = await searchParams;
  const user = await requireUser();
  const person = await db.loanPerson.findFirst({ where: { id, ownerId: user.id } });
  if (!person) notFound();
  return (
    <>
      <PageHeader title="Add amount" back={`/loans/${id}`} subtitle={person.name} />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <AddEntryForm id={id} name={person.name} currency={person.currency} initialType={type === "got" ? "got" : "gave"} />
      </main>
    </>
  );
}
