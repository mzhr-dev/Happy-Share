import Link from "next/link";
import { deleteSettlement } from "@/app/actions/settlements";
import { ConfirmButton } from "@/components/confirm-button";
import { db } from "@/lib/db";
import { canManage } from "@/lib/roles";
import { BottomAction, DesktopAction } from "@/components/home-nav";
import { SwipeRow } from "@/components/swipe-row";
import { Avatar, Balance, EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { loadGroupPage } from "@/lib/group-data";
import { chatUnread } from "@/lib/chat-data";
import { formatMoney, toMajorString } from "@/lib/money";
import { loadKindCard } from "@/lib/kind-card";
import { canChangePayment, viewerOf } from "@/lib/privacy";
import { KindCard } from "./kind-card";
import { OfficePage } from "./office-page";
import { MenuCloser } from "./menu-closer";
import { SentNotice } from "./sent-notice";
import { GroupTabs } from "./tabs";

type Data = Awaited<ReturnType<typeof loadGroupPage>>;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { group } = await requireMembership((await params).id);
  return { title: group.name };
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; show?: string; sent?: string; month?: string; view?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { member: me, group } = await requireMembership(id);
  // An office keeps a book of its own. Only balances from before it was one still use the old view.
  const old = group.kind === "office" && sp.view === "balances";
  if (group.kind === "office" && !old) return <OfficePage member={me} group={group} month={sp.month} sent={!!sp.sent} />;
  const limit = Math.min(Math.max(Number(sp.show) || 30, 30), 1000);
  const viewer = viewerOf(me); // null: may see everything
  const data = await loadGroupPage(id, limit, viewer);
  const cur = group.currency;
  const name = (mid: string) => (mid === me.id ? "You" : data.nameOf.get(mid) ?? "Someone");
  const activeCount = data.members.filter((m) => m.active).length;
  const isNew = data.expenseCount === 0 && data.settlements.length === 0;
  const manages = canManage(me.role);
  // Waiting changes: all of them for admins and managers, your own for members.
  const [waiting, unread, card] = await Promise.all([db.changeRequest.count({ where: { groupId: id, status: "pending", ...(manages ? {} : { memberId: me.id }) } }), chatUnread(id, me.id), loadKindCard(group, me, viewer)]);
  const notice = sp.sent ? (
    <SentNotice href={`/groups/${id}/approvals`} />
  ) : manages && waiting > 0 ? (
    <Link
      href={`/groups/${id}/approvals`}
      className="pop-in mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900 transition hover:bg-amber-100"
    >
      <span aria-hidden="true" className="text-xl">🔔</span>
      <span className="min-w-0 flex-1">
        <b>{waiting} {waiting === 1 ? "change" : "changes"}</b> waiting for your approval
      </span>
      <span className="text-sm font-semibold underline underline-offset-4">Review</span>
    </Link>
  ) : null;

  if (old)
    return (
      <>
        <PageHeader title="Old balances" back={`/groups/${id}`} subtitle={group.name} />
        <main className="mx-auto max-w-2xl space-y-5 px-4 pb-24 pt-4 sm:px-6">
          <p className="text-[15px] text-slate-600">From before this group became an office. Settle them like before; new office expenses don&apos;t add to them.</p>
          <Balances own={!!viewer} data={data} meId={me.id} id={id} cur={cur} name={name} />
        </main>
      </>
    );

  return (
    <>
      <PageHeader
        title={group.icon ? `${group.icon} ${group.name}` : group.name}
        back="/groups"
        subtitle={`${activeCount} ${activeCount === 1 ? "person" : "people"}`}
        right={
          <div className="flex items-center gap-2">
            <ChatLink href={`/groups/${id}/chat`} unread={unread} always={isNew} />
            <DesktopAction href={`/groups/${id}/expenses/new`}>Add expense</DesktopAction>
            <GroupMenu id={id} repeating={data.repeatingCount} isAdmin={me.role === "admin"} waiting={waiting} manages={manages} kind={group.kind} />
          </div>
        }
        wide
      />
      {isNew ? (
        <main className="mx-auto max-w-2xl px-4 pb-32 pt-6 sm:px-6">
          {notice}
          {card && <div className="mb-5"><KindCard card={card} cur={cur} /></div>}
          {viewer ? (
            <EmptyState icon="🧾" title="Nothing here yet">Expenses and payments that involve you show up here. Only admins and managers see everyone&apos;s.</EmptyState>
          ) : (
            <GettingStarted kind={group.kind} id={id} alone={activeCount < 2} />
          )}
        </main>
      ) : (
        // Phones: one column with tabs. Desktop: expenses on the left; your balance and who owes whom pinned on the right.
        <main className="mx-auto max-w-2xl px-4 pb-32 pt-5 sm:px-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10 lg:pt-8">
          <div className="lg:col-span-2">{notice}</div>
          <aside className="space-y-6 lg:sticky lg:top-24 lg:order-2">
            {card && <KindCard card={card} cur={cur} />}
            <Summary own={!!viewer} data={data} meId={me.id} id={id} cur={cur} name={name} />
            <div className="hidden lg:block">
              <Balances own={!!viewer} data={data} meId={me.id} id={id} cur={cur} name={name} />
            </div>
          </aside>
          <div className="mt-5 lg:order-1 lg:mt-0">
            <GroupTabs
              initial={sp.tab === "balances" ? "balances" : "expenses"}
              expenses={<Timeline data={data} me={me} meId={me.id} id={id} cur={cur} name={name} limit={limit} />}
              balances={<Balances own={!!viewer} data={data} meId={me.id} id={id} cur={cur} name={name} />}
              chatHref={`/groups/${id}/chat`}
              chatUnread={unread}
            />
          </div>
        </main>
      )}

      {/* Phones and tablets: a full-width bar at the bottom. Desktop: the button sits in the top bar. */}
      <BottomAction href={`/groups/${id}/expenses/new`}>Add expense</BottomAction>
    </>
  );
}

/** The group chat. Phones reach it from the tabs, so the top bar shows it only on desktop (or before there are tabs). */
function ChatLink({ href, unread, always }: { href: string; unread: number; always: boolean }) {
  return (
    <Link
      href={href}
      aria-label={unread ? `Chat, ${unread} unread` : "Chat"}
      className={`relative h-10 items-center gap-2 rounded-full border border-slate-300 px-3 text-[15px] font-semibold text-ink transition hover:border-slate-400 lg:px-4 ${always ? "inline-flex" : "hidden lg:inline-flex"}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      <span className="hidden lg:inline">Chat</span>
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-credit-700 px-1.5 text-center text-[11px] leading-5 text-on-accent">{unread > 99 ? "99+" : unread}</span>
      )}
    </Link>
  );
}

/** Everything that isn't daily use lives behind one ⋯ button. */
function GroupMenu({ id, repeating, isAdmin, waiting, manages, kind }: { kind: string; id: string; repeating: number; isAdmin: boolean; waiting: number; manages: boolean }) {
  const items = [
    ...(kind === "home" ? [{ href: `/groups/${id}/budget`, icon: "🏠", label: "Home budget" }] : []),
    { href: `/groups/${id}/settings`, icon: "⚙️", label: "Settings & people" },
    { href: `/groups/${id}/approvals`, icon: "✅", label: `${manages ? "Approvals" : "My requests"}${waiting ? ` (${waiting})` : ""}` },
    { href: `/groups/${id}/recurring`, icon: "🔁", label: `Repeating bills${repeating ? ` (${repeating})` : ""}` },
    { href: `/groups/${id}/report`, icon: "📊", label: "Monthly report" },
    { href: `/groups/${id}/activity`, icon: "🕘", label: "Change history" },
  ];
  return (
    <details data-menu className="group relative">
      <MenuCloser />
      <summary
        aria-label="More"
        className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-transparent text-slate-700 transition hover:border-rule hover:bg-sheet active:scale-95 group-open:border-rule group-open:bg-sheet [&::-webkit-details-marker]:hidden"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </summary>
      <div className="pop-in absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-2xl border border-rule bg-sheet p-1.5 shadow-[0_12px_32px_rgb(15_36_18/0.14)]">
        {items.map((it) => (
          <Link key={it.href} href={it.href} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] transition hover:bg-slate-100">
            <span aria-hidden="true">{it.icon}</span>
            {it.label}
          </Link>
        ))}
        {isAdmin && (
          <>
            <div className="mx-2 my-1 border-t border-rule" />
            <Link href={`/groups/${id}/settings#delete-group`} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-semibold text-debit-700 transition hover:bg-debit-50">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
              Delete group
            </Link>
          </>
        )}
      </div>
    </details>
  );
}

/** A brand-new group: show what to do first instead of empty lists. */
function GettingStarted({ kind, id, alone }: { kind: string; id: string; alone: boolean }) {
  return (
    <section className="card p-6 sm:p-8">
      <h2 className="text-[26px] font-semibold tracking-tight">Set up your group</h2>
      <p className="mt-1 text-slate-600">{kind === "home" ? "Add your family, then what the home spends." : "Two steps, then Paynest works out who owes whom."}</p>
      <ol className="mt-5 space-y-3">
        <li>
          <Link href={`/groups/${id}/settings`} className={`flex items-center gap-4 rounded-2xl border p-4 transition hover:border-credit-700 ${alone ? "border-credit-700 bg-credit-50/50" : "border-rule"}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${alone ? "bg-credit-700 text-on-accent" : "bg-credit-100 text-credit-800"}`}>
              {alone ? "1" : "✓"}
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{kind === "home" ? "Add your family" : "Invite friends"}</span>
              <span className="text-sm text-slate-500">{alone ? "Share a link on WhatsApp, or just add their names." : "Done. Add more any time."}</span>
            </span>
            <span className="text-slate-400">›</span>
          </Link>
        </li>
        <li>
          <Link href={`/groups/${id}/expenses/new`} className={`flex items-center gap-4 rounded-2xl border p-4 transition hover:border-credit-700 ${alone ? "border-rule" : "border-credit-700 bg-credit-50/50"}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${alone ? "bg-slate-100 text-slate-500" : "bg-credit-700 text-on-accent"}`}>2</span>
            <span className="flex-1">
              <span className="block font-semibold">Add your first expense</span>
              <span className="text-sm text-slate-500">{"Groceries, rent, a bill: whatever someone paid for."}</span>
            </span>
            <span className="text-slate-400">›</span>
          </Link>
        </li>
      </ol>
    </section>
  );
}

/** One clear answer at the top: what do I owe, or what do I get back, and the next step. */
function Summary({ own, data, meId, id, cur, name }: { own: boolean; data: Data; meId: string; id: string; cur: string; name: (id: string) => string }) {
  const mine = data.balances.get(meId) ?? 0;
  const myTransfers = data.transfers.filter((t) => t.from === meId || t.to === meId);
  const first = myTransfers[0];
  const settleHref = first
    ? `/groups/${id}/settle?from=${first.from}&to=${first.to}&amount=${toMajorString(first.amount)}`
    : `/groups/${id}/settle`;
  const tone = mine < 0 ? "text-debit-700" : mine > 0 ? "text-credit-700" : "text-ink";
  return (
    <section className="card p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-medium text-slate-600">{mine < 0 ? "You owe" : mine > 0 ? "You get back" : "Your balance"}</span>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            mine < 0 ? "bg-debit-50 text-debit-700" : mine > 0 ? "bg-credit-50 text-credit-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {mine === 0 ? "All settled" : `${myTransfers.length} ${myTransfers.length === 1 ? "payment" : "payments"} to clear`}
        </span>
      </div>
      <div className={`amount mt-2 text-[44px] font-semibold leading-none ${tone}`}>{formatMoney(Math.abs(mine), cur)}</div>
      {mine === 0 && <p className="mt-2 text-sm text-slate-500">{own ? `Your share so far is ${formatMoney(data.totalSpent, cur)}.` : `${formatMoney(data.totalSpent, cur)} spent in this group so far.`}</p>}
      {myTransfers.length > 0 && (
        <ul className="mt-5 space-y-2.5 border-t border-rule pt-4 text-[15px]">
          {myTransfers.map((t, i) => {
            const other = t.from === meId ? t.to : t.from;
            return (
              <li key={i} className="flex items-center gap-3">
                <Avatar name={data.nameOf.get(other) ?? "?"} id={other} size="sm" />
                <span className="flex-1 truncate">{t.from === meId ? `You pay ${name(t.to)}` : `${name(t.from)} pays you`}</span>
                <span className="num font-semibold">{formatMoney(t.amount, cur)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {myTransfers.length > 0 && (
        <Link href={settleHref} className={`${mine < 0 ? "btn-primary" : "btn-secondary"} mt-5 w-full py-3`}>
          {mine < 0 ? "Settle up" : "Record a payment I got"}
        </Link>
      )}
    </section>
  );
}

type Row =
  | { kind: "expense"; date: Date; key: string; e: Data["expenses"][number] }
  | { kind: "payment"; date: Date; key: string; s: Data["settlements"][number] };

/** Expenses and payments in one list, newest first, grouped by month. */
function Timeline({ data, me, meId, id, cur, name, limit }: { data: Data; me: { id: string; role: string; userId: string | null }; meId: string; id: string; cur: string; name: (id: string) => string; limit: number }) {
  const rows: Row[] = [
    ...data.expenses.map((e) => ({ kind: "expense" as const, date: e.date, key: e.id, e, at: e.createdAt })),
    ...data.settlements.map((s) => ({ kind: "payment" as const, date: s.date, key: s.id, s, at: s.createdAt })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime() || b.at.getTime() - a.at.getTime());

  const byMonth = new Map<string, Row[]>();
  for (const r of rows) {
    const k = r.date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    byMonth.set(k, [...(byMonth.get(k) ?? []), r]);
  }

  return (
    <div className="space-y-5">
      {[...byMonth].map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{month}</h2>
          <ul className="card divide-y divide-slate-100 overflow-hidden">
            {list.map((r) => (r.kind === "expense" ? <ExpenseRow key={r.key} e={r.e} meId={meId} id={id} cur={cur} name={name} /> : <PaymentRow key={r.key} canDelete={canChangePayment(me, me.userId ?? "", r.s)} s={r.s} id={id} cur={cur} name={name} />))}
          </ul>
        </section>
      ))}
      {data.hasMore && (
        <Link href={`/groups/${id}?show=${limit + 50}`} scroll={false} className="btn-secondary w-full">
          Show older
        </Link>
      )}
    </div>
  );
}

function Tile({ children, tone = "bg-slate-100" }: { children: React.ReactNode; tone?: string }) {
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[22px] ${tone}`} aria-hidden="true">
      {children}
    </span>
  );
}

const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function ExpenseRow({ e, meId, id, cur, name }: { e: Data["expenses"][number]; meId: string; id: string; cur: string; name: (id: string) => string }) {
  const paid = e.payers.find((p) => p.memberId === meId)?.amount ?? 0;
  const share = e.splits.find((s) => s.memberId === meId)?.amount ?? 0;
  const net = paid - share;
  const who =
    e.payers.length === 0 ? "Paid from the old group fund" : e.payers.length === 1 ? `${name(e.payers[0].memberId)} paid` : `${e.payers.length} people paid`;
  return (
    <li>
      <Link href={`/groups/${id}/expenses/${e.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-100">
        <Tile>{categoryOf(e.category).icon}</Tile>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">
            {e.recurringBillId && <span title="Repeats every month or week" aria-label="Repeating">🔁 </span>}
            {e.description}
          </div>
          <div className="truncate text-[13px] text-slate-500">
            {who} <span className="num">{formatMoney(e.amount, cur)}</span>, {shortDate(e.date)}
          </div>
        </div>
        <div className="text-right">
          {paid === 0 && share === 0 ? (
            <div className="text-xs text-slate-400">not in this</div>
          ) : e.payers.length === 0 || net === 0 ? (
            <>
              <div className="text-[11px] text-slate-500">your share</div>
              <div className="num text-sm font-semibold text-slate-700">{formatMoney(share, cur)}</div>
            </>
          ) : (
            <>
              <div className="text-[11px] text-slate-500">{net > 0 ? "you get back" : "you owe"}</div>
              <div className={`num text-sm font-semibold ${net > 0 ? "text-credit-700" : "text-debit-700"}`}>{formatMoney(Math.abs(net), cur)}</div>
            </>
          )}
        </div>
      </Link>
    </li>
  );
}

function PaymentRow({ canDelete, s, id, cur, name }: { canDelete: boolean; s: Data["settlements"][number]; id: string; cur: string; name: (id: string) => string }) {
  const row = (
    <div className="flex items-center gap-3 bg-credit-50/50 px-4 py-3.5">
      <Tile tone="bg-credit-100">🤝</Tile>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">
          {name(s.fromMemberId)} paid {name(s.toMemberId) === "You" ? "you" : name(s.toMemberId)}
        </div>
        <div className="truncate text-[13px] text-slate-500">Payment, {shortDate(s.date)}{s.note ? `: ${s.note}` : ""}</div>
      </div>
      <span className="num text-sm font-semibold text-slate-700">{formatMoney(s.amount, cur)}</span>
      {canDelete && <ConfirmButton
        action={deleteSettlement.bind(null, id, s.id)}
        message="Delete this payment? Balances will change back."
        confirmLabel="Delete"
        className="-m-1 rounded-lg p-2.5 text-slate-400 hover:bg-debit-50 hover:text-debit-700"
        label="Delete payment"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
      </ConfirmButton>}
    </div>
  );
  return canDelete ? <SwipeRow onDelete={deleteSettlement.bind(null, id, s.id)}>{row}</SwipeRow> : <li>{row}</li>;
}

function Balances({ own, data, meId, id, cur, name }: { own: boolean; data: Data; meId: string; id: string; cur: string; name: (id: string) => string }) {
  const people = data.members
    .filter((m) => !own || m.id === meId)
    .filter((m) => m.active || (data.balances.get(m.id) ?? 0) !== 0)
    .sort((a, b) => (data.balances.get(b.id) ?? 0) - (data.balances.get(a.id) ?? 0));
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-1 section-title">To settle up</h2>
        {data.transfers.length === 0 ? (
          <p className="card px-4 py-5 text-center text-[15px] text-slate-600">✅ {own ? "You're settled up." : "Everyone is settled up. Nobody owes anything."}</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-slate-500">{own ? "What clears your balance." : "The fewest payments that clear everything."} Tap “Mark as paid” once the money is handed over.</p>
            <ul className="card divide-y divide-slate-100">
              {data.transfers.map((t, i) => {
                const mine = t.from === meId || t.to === meId;
                return (
                  <li key={i} className={`flex items-center gap-3 px-4 py-3 ${mine ? "bg-credit-50/60" : ""}`}>
                    <div className="min-w-0 flex-1 text-[15px]">
                      <span className="font-semibold">{name(t.from)}</span> {t.from === meId ? "pay" : "pays"}{" "}
                      <span className="font-semibold">{name(t.to) === "You" ? "you" : name(t.to)}</span>
                      <div className="num text-base font-bold text-ink">{formatMoney(t.amount, cur)}</div>
                    </div>
                    <Link href={`/groups/${id}/settle?from=${t.from}&to=${t.to}&amount=${toMajorString(t.amount)}`} className="btn-secondary px-3 py-2 text-sm">
                      Mark as paid
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
      <section>
        <h2 className="mb-1 section-title">{own ? "You" : "Everyone"}</h2>
        <p className="mb-2 text-sm text-slate-500">{own ? "Tap for your statement: every expense and payment of yours, ready to share." : "Tap a person for their statement: every expense and payment, ready to share."}</p>
        <ul className="card divide-y divide-slate-100">
          {people.map((m) => {
            const b = data.balances.get(m.id) ?? 0;
            return (
              <li key={m.id}>
                <Link href={`/groups/${id}/report/${m.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 active:bg-slate-100">
                <Avatar name={m.name} id={m.id} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">
                    {m.name}
                    {m.id === meId && <span className="text-slate-400"> (you)</span>}
                  </div>
                  <div className="text-xs text-slate-500">{b > 0 ? "gets back" : b < 0 ? "owes" : "settled up"} · statement</div>
                </div>
                <Balance amount={b} currency={cur} />
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-slate-400" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
