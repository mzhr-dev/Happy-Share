import { OnlyInBrowser } from "@/components/get-app";
import Link from "next/link";
import { currentUser } from "@clerk/nextjs/server";
import { ProfilePhoto } from "@/components/profile-photo";
import { SampleDataButton } from "@/components/sample-data-button";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LockSetting } from "./lock-setting";
import { PushSetting } from "@/components/notify-ui";
import { LinkRow, Row, RowGroup } from "./rows";
import { SignOut } from "./sign-out";
import { ThemePicker } from "./theme-picker";

export const metadata = { title: "Your account" };

/** If you changed your name on the profile page, use the new name in Paynest too. */
async function syncName(user: { id: string; name: string }) {
  try {
    const cu = await currentUser();
    const name = [cu?.firstName, cu?.lastName].filter(Boolean).join(" ").trim();
    if (name && name !== user.name) {
      await db.user.update({ where: { id: user.id }, data: { name } });
      return name;
    }
  } catch {
    // Name stays as it is; nothing for the person to do.
  }
  return user.name;
}

export default async function AccountPage() {
  const user = await requireUser();
  const name = await syncName(user);
  return (
    <>
      <PageHeader title="Your account" back="/groups" />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-6">
        <Link href="/account/profile" className="card flex items-center gap-4 p-5 transition hover:bg-slate-50 active:bg-slate-100">
          <ProfilePhoto name={name} size={60} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-semibold tracking-tight">{name}</span>
            <span className="block truncate text-sm text-slate-500">{user.email}</span>
          </span>
          <span className="shrink-0 rounded-full border border-rule px-3 py-1.5 text-sm font-semibold text-ink">Edit</span>
        </Link>

        <RowGroup title="Sign-in">
          <LinkRow href="/account/profile" icon="person" title="Name, photo and email" hint="How you appear to people in your groups" />
          <LinkRow href="/account/profile/security" icon="key" title="Password and devices" hint="Change your password, see where you're signed in" />
        </RowGroup>

        <RowGroup title="This phone">
          <Row icon="sun">
            <p className="mb-2 text-[15px] font-medium">Appearance</p>
            <ThemePicker />
          </Row>
          <Row icon="bell">
            <PushSetting />
          </Row>
          <Row icon="finger">
            <LockSetting />
          </Row>
        </RowGroup>

        <OnlyInBrowser>
          <RowGroup title="App">
            <LinkRow href="/download" icon="download" title="Get the Paynest app" hint="For Android, iPhone or your computer" />
          </RowGroup>
        </OnlyInBrowser>

        <RowGroup title="Try Paynest">
          <Row icon="spark">
            <p className="text-[15px] font-medium">Sample groups</p>
            <p className="mb-3 text-[13px] leading-snug text-slate-500">
              Two groups with made-up people and expenses to explore. Delete them any time from each group&apos;s settings.
            </p>
            <SampleDataButton />
          </Row>
        </RowGroup>

        <RowGroup title="Privacy">
          <LinkRow href="/privacy" icon="shield" title="Privacy policy" hint="What Paynest keeps and why" />
          <LinkRow href="/account/delete" icon="trash" title="Delete account" hint="Remove your login and your data" tone="danger" />
        </RowGroup>

        <SignOut />
      </main>
    </>
  );
}
