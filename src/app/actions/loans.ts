"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { CURRENCIES, toMinor } from "@/lib/money";

/** The person, only if they are on the signed-in user's own list. */
async function myPerson(personId: string) {
  const user = await requireUser();
  const person = await db.loanPerson.findFirst({ where: { id: personId, ownerId: user.id } });
  if (!person) redirect("/loans");
  return { user, person };
}

type Entry = { type: "gave" | "got"; amount: number; date: Date; note: string | null };

/** Reads type, amount, date and note. Amount may be left empty when `optional`. */
function readEntry(formData: FormData, optional = false): { entry?: Entry; error?: string } {
  const type = String(formData.get("type") ?? "");
  const raw = String(formData.get("amount") ?? "").trim();
  const dateStr = String(formData.get("date") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 120) || null;
  if (optional && !raw) return {};
  if (type !== "gave" && type !== "got") return { error: "Choose whether you gave or got the money." };
  const amount = toMinor(raw);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount." };
  if (amount > 100_000_000_000) return { error: "That amount is too large." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return { error: "Pick a date." };
  return { entry: { type, amount, date: new Date(`${dateStr}T12:00:00Z`), note } };
}

export async function addLoanPerson(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const currency = String(formData.get("currency") ?? "");
  if (!name) return { error: "Enter their name." };
  if (!CURRENCIES[currency]) return { error: "Pick a currency." };
  const { entry, error } = readEntry(formData, true);
  if (error) return { error };

  const person = await db.loanPerson.create({
    data: { ownerId: user.id, name, currency, entries: entry ? { create: entry } : undefined },
  });
  revalidatePath("/loans");
  redirect(`/loans/${person.id}`);
}

export async function addLoanEntry(personId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { person } = await myPerson(personId);
  const { entry, error } = readEntry(formData);
  if (error || !entry) return { error: error ?? "Enter a valid amount." };
  await db.loanEntry.create({ data: { ...entry, personId: person.id } });
  revalidatePath("/loans", "layout");
  redirect(`/loans/${person.id}`);
}

export async function deleteLoanEntry(personId: string, entryId: string) {
  const { person } = await myPerson(personId);
  await db.loanEntry.deleteMany({ where: { id: entryId, personId: person.id } });
  revalidatePath("/loans", "layout");
}

export async function renameLoanPerson(personId: string, _: FormState, formData: FormData): Promise<FormState> {
  const { person } = await myPerson(personId);
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: "Enter their name." };
  await db.loanPerson.update({ where: { id: person.id }, data: { name } });
  revalidatePath("/loans", "layout");
  redirect(`/loans/${person.id}`);
}

export async function deleteLoanPerson(personId: string) {
  const { person } = await myPerson(personId);
  await db.loanPerson.delete({ where: { id: person.id } }); // their entries go with them
  revalidatePath("/loans", "layout");
  redirect("/loans");
}
