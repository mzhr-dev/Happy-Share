import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { LinkRow, RowGroup } from "../../rows";
import { ProfileManager } from "./manager";

export const metadata = { title: "Your profile" };

export default async function ProfilePage({ params }: { params: Promise<{ rest?: string[] }> }) {
  await requireUser();
  const { rest = [] } = await params;
  const security = rest[0] === "security";
  return (
    <>
      <PageHeader title={security ? "Password and devices" : "Name, photo and email"} back="/account" />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-5">
        <p className="px-1 text-[15px] text-slate-500">
          {security
            ? "Set or change your password, and sign out of phones or computers you don't use any more."
            : "This is how people in your groups see you."}
        </p>
        <ProfileManager />
        {security && (
          <RowGroup>
            {/* Our own delete page, so your Paynest data goes too (Clerk's built-in one is hidden). */}
            <LinkRow href="/account/delete" icon="trash" title="Delete account" hint="Remove your login and your data" tone="danger" />
          </RowGroup>
        )}
      </main>
    </>
  );
}
