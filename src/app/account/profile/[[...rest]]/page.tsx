import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { ProfileManager } from "./manager";

export const metadata = { title: "Your profile" };

export default async function ProfilePage({ params }: { params: Promise<{ rest?: string[] }> }) {
  await requireUser();
  const { rest = [] } = await params;
  const security = rest[0] === "security";
  const tabs = [
    { href: "/account/profile", label: "Profile", on: !security },
    { href: "/account/profile/security", label: "Security", on: security },
  ];
  return (
    <>
      <PageHeader title={security ? "Password and devices" : "Name, photo and email"} back="/account" />
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-5">
        <nav aria-label="Profile sections" className="relative mb-5 grid grid-cols-2 rounded-full bg-slate-100 p-1 text-[15px] font-semibold">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              replace
              aria-current={t.on ? "page" : undefined}
              className={`rounded-full py-2.5 text-center transition ${t.on ? "bg-sheet text-ink shadow-[0_1px_3px_rgb(15_36_18/0.12)] dark:bg-slate-300" : "text-slate-500 hover:text-ink"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <ProfileManager />
      </main>
    </>
  );
}
