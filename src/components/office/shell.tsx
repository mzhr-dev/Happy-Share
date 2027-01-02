import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { MenuCloser } from "@/app/groups/[id]/menu-closer";

type Tab = "ledger" | "staff" | "repeating" | "pay";
type Action = { href: string; label: string };

const PATHS: Record<string, string> = {
  ledger: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6",
  staff: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5",
  repeating: "M4 11a7 7 0 0 1 12-4l3 3M19 5v5h-5M20 13a7 7 0 0 1-12 4l-3-3M5 19v-5h5",
  pay: "M4 7h16v11H4zM4 11h16M8 15h3",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
};
const Glyph = ({ name }: { name: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/**
 * The frame of every main office page: its own sections, always one tap away, and the page's main
 * actions (in the bar on desktop, at the bottom on phones).
 */
export function OfficeShell({
  id,
  group,
  me,
  tab,
  manages,
  unread = 0,
  waiting = 0,
  actions = [],
  oldBalances = false,
  children,
}: {
  id: string;
  group: { name: string; icon: string };
  me: { id: string; role: string };
  tab: Tab;
  manages: boolean;
  unread?: number;
  waiting?: number;
  actions?: Action[];
  oldBalances?: boolean;
  children: React.ReactNode;
}) {
  const tabs: { key: string; href: string; label: string; badge?: number }[] = manages
    ? [
        { key: "ledger", href: `/groups/${id}`, label: "Ledger" },
        { key: "staff", href: `/groups/${id}/salary`, label: "Staff" },
        { key: "repeating", href: `/groups/${id}/recurring`, label: "Repeating" },
        { key: "chat", href: `/groups/${id}/chat`, label: "Chat", badge: unread },
      ]
    : [
        { key: "ledger", href: `/groups/${id}`, label: "Overview" },
        { key: "pay", href: `/groups/${id}/salary/${me.id}`, label: "My pay" },
        { key: "chat", href: `/groups/${id}/chat`, label: "Chat", badge: unread },
      ];
  const menu = [
    { href: `/groups/${id}/approvals`, icon: "✅", label: `${manages ? "Approvals" : "My requests"}${waiting ? ` (${waiting})` : ""}` },
    { href: `/groups/${id}/activity`, icon: "🕘", label: "Change history" },
    ...(oldBalances ? [{ href: `/groups/${id}?view=balances`, icon: "🤝", label: "Old balances" }] : []),
    { href: `/groups/${id}/settings`, icon: "⚙️", label: "Office settings" },
  ];
  return (
    <>
      <PageHeader
        title={group.icon ? `${group.icon} ${group.name}` : group.name}
        back="/groups"
        wide
        right={
          <div className="flex items-center gap-2">
            {actions.map((a, i) => (
              <Link key={a.href} href={a.href} className={`${i ? "btn-secondary" : "btn-primary"} hidden px-5 lg:inline-flex`}>
                + {a.label}
              </Link>
            ))}
            <details data-menu className="group relative">
              <MenuCloser />
              <summary aria-label="More" className="relative flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 active:scale-95 [&::-webkit-details-marker]:hidden">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
              </summary>
              <div className="pop-in absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-2xl border border-rule bg-sheet p-1.5 shadow-[0_12px_32px_rgb(15_36_18/0.14)]">
                {menu.map((it) => (
                  <Link key={it.href} href={it.href} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] transition hover:bg-slate-100">
                    <span aria-hidden="true">{it.icon}</span>
                    {it.label}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        }
      />
      <nav aria-label="Office" className="sticky top-[61px] z-10 border-b border-rule bg-sheet">
        <div className={`mx-auto grid max-w-6xl px-2 sm:flex sm:gap-2 sm:px-4 ${tabs.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              aria-current={t.key === tab ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 px-2 pb-2 pt-2.5 text-[13px] font-semibold transition sm:flex-row sm:gap-2 sm:px-4 sm:py-3.5 sm:text-[15px] ${
                t.key === tab ? "text-credit-700 after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-credit-700" : "text-slate-500 hover:text-ink"
              }`}
            >
              <span className="relative">
                <Glyph name={t.key} />
                {!!t.badge && <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-credit-700 px-1 text-center text-[11px] leading-[18px] text-on-accent" aria-label={`${t.badge} unread`}>{t.badge > 99 ? "99+" : t.badge}</span>}
              </span>
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
      {children}
      {actions.length > 0 && (
        <div data-slide className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper/95 to-transparent safe-bottom pt-8 lg:hidden">
          <div className={`mx-auto grid max-w-2xl gap-3 px-4 sm:px-6 ${actions.length > 1 ? "grid-cols-2" : ""}`}>
            {actions.map((a, i) => (
              <Link key={a.href} href={a.href} className={`${i ? "btn-secondary bg-sheet" : "btn-primary"} py-4 text-[17px]`}>
                + {a.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** Changes waiting for an admin or manager. */
export function WaitingNotice({ id, waiting }: { id: string; waiting: number }) {
  return (
    <Link href={`/groups/${id}/approvals`} className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900 transition hover:bg-amber-100">
      <span aria-hidden="true" className="text-xl">🔔</span>
      <span className="min-w-0 flex-1"><b>{waiting} {waiting === 1 ? "request" : "requests"}</b> from staff to approve</span>
      <span className="text-sm font-semibold underline underline-offset-4">Review</span>
    </Link>
  );
}
