import Link from "next/link";
import { BellIcon } from "@/components/notify-ui";
import { ProfilePhoto } from "@/components/profile-photo";
import { Logo } from "@/components/ui";

/** Top bar of the two home screens (Groups and Loans), with the switch between them. */
export function HomeHeader({ userName, active, unread = 0 }: { userName: string; active: "groups" | "loans"; unread?: number }) {
  const tabs = [
    { key: "groups", href: "/groups", label: "Groups" },
    { key: "loans", href: "/loans", label: "Loans" },
  ] as const;
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-sheet/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo className="shrink-0 text-lg" wordClassName="max-[359px]:sr-only" />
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
        <div className="flex items-center gap-1.5 text-sm text-slate-600 sm:gap-3">
          <span className="hidden md:inline">{userName}</span>
          <Link
            href="/notifications"
            prefetch={false}
            aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-slate-100 active:scale-90"
          >
            <BellIcon size={22} />
            {unread > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-debit-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-sheet">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link
            href="/account"
            aria-label="Your account"
            className="rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-sheet transition hover:ring-credit-200 active:scale-95"
          >
            <ProfilePhoto name={userName} size={36} />
          </Link>
        </div>
      </div>
    </header>
  );
}

/** The big green button pinned to the bottom on phones and tablets (desktop shows <DesktopAction> in the page instead). */
export function BottomAction({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <div data-slide className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper/95 to-transparent safe-bottom pt-8 lg:hidden">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <Link href={href} className="btn-primary w-full py-4 text-[17px] shadow-[0_8px_24px_rgb(16_138_0/0.3)]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {children}
        </Link>
      </div>
    </div>
  );
}

/** Desktop version of the main button, placed in the page next to a heading. */
export function DesktopAction({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="btn-primary hidden px-5 lg:inline-flex">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      {children}
    </Link>
  );
}
