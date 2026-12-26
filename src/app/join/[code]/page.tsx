import Link from "next/link";
import { redirect } from "next/navigation";
import { OpenInApp } from "@/components/open-in-app";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { JoinForm } from "./form";

export const metadata = { title: "Join group" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/join/${code}`)}`);

  const group = await db.group.findUnique({
    where: { inviteCode: code },
    include: { members: { where: { active: true }, orderBy: [{ createdAt: "asc" }, { name: "asc" }] } },
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <Link href="/groups"><Logo className="text-lg" /></Link>
      <div className="flex flex-1 flex-col justify-center py-10">
        {!group ? (
          <div className="card p-6 text-center">
            <div className="mb-2 text-4xl">🔗</div>
            <h1 className="text-lg font-bold">This invite link doesn&apos;t work</h1>
            <p className="mt-1 text-sm text-slate-600">It may have been reset. Ask a group member for a new link.</p>
          </div>
        ) : group.members.some((m) => m.userId === user.id) ? (
          redirect(`/groups/${group.id}`)
        ) : (
          <>
            <p className="text-sm text-slate-500">You&apos;ve been invited to</p>
            <h1 className="mb-1 text-2xl font-bold tracking-tight">{group.name}</h1>
            <p className="mb-6 text-sm text-slate-600">{group.members.map((m) => m.name).join(", ")}</p>
            <OpenInApp code={code} />
            <JoinForm
              code={code}
              userName={user.name}
              unclaimed={group.members.filter((m) => !m.userId).map((m) => ({ id: m.id, name: m.name }))}
            />
          </>
        )}
      </div>
    </main>
  );
}
