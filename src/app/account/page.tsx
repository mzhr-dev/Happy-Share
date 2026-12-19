import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { SampleDataButton } from "@/components/sample-data-button";
import { DeleteAccountForm } from "./delete-form";
import { LockSetting } from "./lock-setting";
import { ThemePicker } from "./theme-picker";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Your account" back="/groups" />
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <section className="card p-5">
          <p className="font-semibold">{user.name}</p>
          <p className="text-sm text-slate-600">{user.email}</p>
          <p className="mt-4 text-sm text-slate-600">
            Read how Paynest uses your data in the <Link href="/privacy" className="font-semibold text-credit-800 underline">privacy policy</Link>.
          </p>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">Appearance</h2>
          <ThemePicker />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">App lock</h2>
          <LockSetting />
        </section>

        <section className="card p-5">
          <h2 className="text-lg font-semibold">Sample data</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">
            Adds two groups with made-up people, expenses, payments and repeating bills, so you can try every part of
            Paynest. Delete them any time from each group&apos;s settings page.
          </p>
          <SampleDataButton />
        </section>

        <section className="card border-debit-200 p-5">
          <h2 className="text-lg font-semibold">Delete account</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>Your login, name and email are deleted for good.</li>
            <li>Groups that only you joined are deleted with all their expenses.</li>
            <li>Your loans are deleted.</li>
            <li>In groups shared with others, past expenses stay so their balances remain correct. Your name stays on them, no longer linked to you.</li>
          </ul>
          <div className="mt-5">
            <DeleteAccountForm />
          </div>
        </section>
      </main>
    </>
  );
}
