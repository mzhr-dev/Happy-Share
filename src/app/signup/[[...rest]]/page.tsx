import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OpenInApp } from "@/components/open-in-app";
import { Logo } from "@/components/ui";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata = { title: "Sign up" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  const invite = /^\/join\/([\w-]+)$/.exec(next)?.[1];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <Link href="/"><Logo className="text-lg" /></Link>
      <div className="flex flex-1 flex-col items-center justify-center py-10">
        <h1 className="mb-6 self-start text-2xl font-bold tracking-tight">Create your account</h1>
        {invite && <OpenInApp code={invite} />}
        <SignUp path="/signup" routing="path" forceRedirectUrl={next} signInForceRedirectUrl={next} />
      </div>
    </main>
  );
}
