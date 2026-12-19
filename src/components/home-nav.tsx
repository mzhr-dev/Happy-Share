import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/ui";

/** Top bar of the two home screens (Groups and Loans), with the switch between them. */
export function HomeHeader({ userName, active }: { userName: string; active: "groups" | "loans" }) {
  const tabs = [
    { key: "groups", href: "/groups", label: "Groups" },
    { key: "loans", href: "/loans", label: "Loans" },
  ] as const;
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-sheet/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo className="text-lg" />
        <nav aria-label="Sections" className="relative grid grid-cols-2 rounded-full bg-slate-100 p-1 text-sm font-semibold">
          <span
            aria-hidden="true"
            className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-sheet shadow-[0_1px_3px_rgb(15_36_18/0.12)] dark:bg-slate-300 ${
              active === "loans" ? "translate-x-full" : ""
            }`}
          />
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={active === t.key ? "page" : undefined}
              className={`relative z-[1] rounded-full px-3 py-1.5 text-center transition-colors sm:px-5 ${
                active === t.key ? "text-ink" : "text-slate-500 hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="hidden md:inline">{userName}</span>
          <UserButton>
            <UserButton.MenuItems>
              <UserButton.Link
                label="Account and privacy"
                href="/account"
                labelIcon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /></svg>}
              />
            </UserButton.MenuItems>
          </UserButton>
        </div>
      </div>
    </header>
  );
}

/** The big green button pinned to the bottom (phones) or floating in the corner (desktop). */
export function BottomAction({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper/95 to-transparent pb-5 pt-8 lg:inset-x-auto lg:right-8 lg:bottom-8 lg:bg-none lg:p-0">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:p-0">
        <Link href={href} className="btn-primary w-full py-4 text-[17px] shadow-[0_8px_24px_rgb(16_138_0/0.3)] lg:px-7">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {children}
        </Link>
      </div>
    </div>
  );
}
