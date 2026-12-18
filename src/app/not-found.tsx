import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center">
      <div className="mb-3 text-5xl">🤷</div>
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-1 text-sm text-slate-600">It may have been deleted, or you&apos;re not a member of this group.</p>
      <Link href="/groups" className="btn-primary mt-6">Go to your groups</Link>
    </main>
  );
}
