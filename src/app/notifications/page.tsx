import Link from "next/link";
import { MarkRead, NotifyPrompt } from "@/components/notify-ui";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Notifications" };

const ICONS: Record<string, { path: React.ReactNode; tone: string }> = {
  expense: { path: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>, tone: "bg-credit-50 text-credit-700" },
  payment: { path: <><path d="M3 7h13l-3-3M21 17H8l3 3" /></>, tone: "bg-sky-50 text-sky-700" },
  request: { path: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, tone: "bg-amber-50 text-amber-700" },
  decision: { path: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></>, tone: "bg-credit-50 text-credit-700" },
  role: { path: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />, tone: "bg-violet-50 text-violet-700" },
  mention: { path: <><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z" /><path d="M9 11h6" /></>, tone: "bg-amber-50 text-amber-700" },
  member: { path: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5M17 8v6M14 11h6" /></>, tone: "bg-slate-100 text-slate-600" },
};

function when(d: Date, now: Date) {
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function section(d: Date, now: Date) {
  const day = (x: Date) => Math.floor((x.getTime() - x.getTimezoneOffset() * 60000) / 864e5);
  const diff = day(now) - day(d);
  return diff <= 0 ? "Today" : diff === 1 ? "Yesterday" : "Earlier";
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const now = new Date();
  // Still shown as new for a minute after opening, since opening the list marks everything read.
  const isNew = (n: { readAt: Date | null }) => !n.readAt || now.getTime() - n.readAt.getTime() < 60_000;
  const unread = items.filter((n) => !n.readAt).length;
  const fresh = items.filter(isNew).length;
  const groups: { label: string; items: typeof items }[] = [];
  for (const n of items) {
    const label = section(n.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }

  return (
    <>
      <PageHeader title="Notifications" back="/groups" subtitle={fresh ? `${fresh} new` : undefined} />
      <MarkRead unread={unread} />
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6">
        <NotifyPrompt />
        {items.length === 0 ? (
          <EmptyState icon="🔔" title="Nothing yet">
            When someone adds an expense, pays you, or a change needs your approval, you&apos;ll see it here.
          </EmptyState>
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.label}>
                <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{g.label}</h2>
                <ul className="card divide-y divide-rule overflow-hidden">
                  {g.items.map((n) => {
                    const icon = ICONS[n.kind] ?? ICONS.member;
                    return (
                      <li key={n.id}>
                        <Link href={n.url} className={`flex gap-3 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100 ${isNew(n) ? "bg-credit-50/40" : ""}`}>
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${icon.tone}`}>
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              {icon.path}
                            </svg>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="truncate text-[13px] font-semibold text-slate-500">{n.title}</span>
                              <span className="shrink-0 text-xs text-slate-400">{when(n.createdAt, now)}</span>
                            </span>
                            <span className={`mt-0.5 block text-[15px] leading-snug ${isNew(n) ? "font-medium text-ink" : "text-slate-700"}`}>{n.body}</span>
                          </span>
                          {isNew(n) && <span aria-label="New" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-credit-600" />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
