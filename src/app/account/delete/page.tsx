import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { DeleteAccountForm } from "../delete-form";

export const metadata = { title: "Delete account" };

export default async function DeleteAccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Delete account" back="/account" subtitle={user.email} />
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-16 pt-6">
        <section className="card p-5">
          <h2 className="text-lg font-semibold">What happens</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] text-slate-600">
            <li>Your login, name and email are deleted for good.</li>
            <li>Groups that only you joined are deleted with all their expenses.</li>
            <li>Your loans are deleted.</li>
            <li>In groups shared with others, past expenses stay so their balances remain correct. Your name stays on them, no longer linked to you.</li>
          </ul>
        </section>
        <section className="card border-debit-200 p-5">
          <DeleteAccountForm />
        </section>
      </main>
    </>
  );
}
