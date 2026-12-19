import Link from "next/link";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="19 December 2026">
      <p>
        Paynest helps groups of people keep track of money they spend together. This page explains what information
        Paynest keeps, why, who helps us run it, and how you can delete it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Your account:</strong> your name and email address, and your password or the sign-in service you chose (such as Google). Passwords are handled by our sign-in provider; we never see them.</li>
        <li><strong>What you and your group add:</strong> group names, the names of people in a group, expenses (description, amount, date, category, who paid and who shares it), payments between people, and repeating bills.</li>
        <li><strong>Your loans:</strong> the names of people you lent money to or borrowed from, and the amounts, dates and notes you add.</li>
        <li><strong>Notifications:</strong> a list of recent changes in your groups (for the bell), and, if you turn on notifications on a device, an address your browser or phone gives us so we can send them. Turning notifications off on that device deletes this address.</li>
        <li><strong>Technical data:</strong> a sign-in cookie that keeps you logged in, and basic server logs (such as time of a request and errors) that our hosting provider keeps for a short time to keep the service running and secure.</li>
      </ul>
      <p>We don&apos;t use advertising, we don&apos;t track you across other apps or websites, and we don&apos;t collect your location, contacts or photos.</p>

      <h2>How we use it</h2>
      <ul>
        <li>To run the app: show your groups, work out who owes whom, and share a group&apos;s expenses with the people in it.</li>
        <li>To keep accounts secure, for example by sending sign-in and verification emails.</li>
        <li>To find and fix problems.</li>
      </ul>
      <p>We never sell your information or share it with advertisers.</p>

      <h2>Who can see your information</h2>
      <p>
        People in a group can see that group&apos;s expenses, payments and member names. Nobody outside a group can see it. Your loans are private: only you can see them. If you turn on the fingerprint lock, your fingerprint or face never leaves your phone; Paynest only keeps a note on that phone that the lock is on.
        Anyone with a group&apos;s invite link can join that group, so share the link only with people you trust.
      </p>

      <h2>Companies that help us run Paynest</h2>
      <ul>
        <li><strong>Clerk</strong> (sign-in and accounts)</li>
        <li><strong>Vercel</strong> (hosting the app)</li>
        <li><strong>Supabase</strong> (the database, stored in the European Union)</li>
      </ul>
      <p>They process data only to provide their service to us. All data is sent over encrypted connections.</p>

      <h2>How long we keep it</h2>
      <p>
        We keep your information while you have an account. When you delete your account, your login, name and email are
        deleted straight away. Groups that only you joined are deleted with everything in them. In groups you share with
        others, past expenses stay so everyone else&apos;s balances remain correct; your name stays on those entries but is
        no longer linked to any account or email.
      </p>

      <h2>Deleting your account</h2>
      <p>
        In the app, tap your picture to open <strong>Your account</strong>, then tap <strong>Delete account</strong>.
        See <Link href="/delete-account">how to delete your account</Link> for the full steps.
      </p>

      <h2>Children</h2>
      <p>Paynest is not meant for children under 13, and we don&apos;t knowingly collect their information.</p>

      <h2>Your rights</h2>
      <p>
        You can see and correct your information in the app, and delete it at any time. Depending on where you live, you
        may have more rights, such as getting a copy of your data. To ask about any of this, contact us at the email
        address shown on Paynest&apos;s Google Play page.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll update the date at the top of this page.</p>
    </LegalPage>
  );
}
