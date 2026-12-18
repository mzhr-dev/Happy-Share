import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign up" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(next?.startsWith("/") && !next.startsWith("//") ? next : "/groups");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <Link href="/"><Logo className="text-lg" /></Link>
      <div className="flex flex-1 flex-col justify-center py-10">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Create your account</h1>
        <div className="card p-5">
          <AuthForm mode="signup" next={next} />
        </div>
      </div>
    </main>
  );
}
