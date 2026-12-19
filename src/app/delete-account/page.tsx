import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Delete your account" };

export default async function DeleteAccountInfo() {
  const user = await getCurrentUser();
  return (
    <LegalPage title="Delete your Paynest account">
      <p>You can delete your Paynest account and its data yourself at any time, in the app or on this website.</p>

      <h2>How to delete it</h2>
      <ol>
        <li>Log in to Paynest, in the app or at this website.</li>
        <li>Tap your picture at the top of your groups to open <strong>Your account</strong>.</li>
        <li>Tap <strong>Delete account</strong>, type DELETE and tap <strong>Delete my account</strong>.</li>
      </ol>
      <div className="not-prose pt-2">
        <Link href={user ? "/account/delete" : "/login?next=/account/delete"} className="btn-primary">
          {user ? "Go to account settings" : "Log in to delete your account"}
        </Link>
      </div>

      <h2>What gets deleted</h2>
      <ul>
        <li>Your login, name and email address: deleted straight away.</li>
        <li>Groups that only you joined: deleted with all their expenses, payments and bills.</li>
        <li>Your loans: every person and amount you added.</li>
      </ul>

      <h2>What is kept</h2>
      <p>
        In groups you share with other people, past expenses and payments stay so everyone else&apos;s balances remain
        correct. Your name stays on those entries as the group typed it, but it is no longer linked to any account or
        email address. Nothing else is kept.
      </p>

      <p>Read more in our <Link href="/privacy">privacy policy</Link>.</p>
    </LegalPage>
  );
}
