import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import { loadGroupSummary } from "@/lib/group-data";
import { formatMoney } from "@/lib/money";
import { expenseWhere, ownParts, paymentWhere, viewerOf } from "@/lib/privacy";
import { buildMonthReport, monthKey, monthLabel, parseMonth, reportText, shiftMonth } from "@/lib/report";
import { ShareReport } from "./share";

export const metadata = { title: "Monthly report" };

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { id } = await params;
  const { member: me, group } = await requireMembership(id);
  if (group.kind === "office") redirect(`/groups/${id}`); // the ledger is an office's report
  const viewer = viewerOf(me);
  const thisMonth = monthKey(new Date());
  const requested = parseMonth((await searchParams).month);
  const month = requested && requested <= thisMonth ? requested : thisMonth;
  // Only this month's rows are loaded; balances come from the database totals.
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
  const inMonth = { groupId: id, date: { gte: start, lt: end } };
  const [data, expenses, settlements] = await Promise.all([
    loadGroupSummary(id, viewer),
    db.expense.findMany({ where: { ...inMonth, ...expenseWhere(viewer) }, include: { payers: true, splits: true } }),
    db.settlement.findMany({ where: { ...inMonth, ...paymentWhere(viewer) }, select: { date: true, amount: true } }),
  ]);
  const cur = group.currency;
  const m = (n: number) => formatMoney(n, cur);
  const name = (mid: string) => (mid === me.id ? "You" : data.nameOf.get(mid) ?? "Someone");

  const r = buildMonthReport(month, data.members.map((x) => x.id), ownParts(expenses, viewer), settlements);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const text = reportText(r, {
    groupName: group.name,
    currency: cur,
    nameOf: (mid) => data.nameOf.get(mid) ?? "Someone",
    own: !!viewer,
    transfers: data.transfers,
    link: `${proto}://${host}/groups/${id}`,
  });
  const maxCat = Math.max(1, ...r.categories.map((c) => c.amount));

  return (
    <>
      <PageHeader title="Monthly report" back={`/groups/${id}`} subtitle={group.name} />
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-4">
        <nav className="mb-4 flex items-center justify-between">
          <Link href={`/groups/${id}/report?month=${shiftMonth(month, -1)}`} replace className="btn-secondary h-10 w-10 p-0" aria-label="Previous month">‹</Link>
          <h2 className="text-lg font-bold">{monthLabel(month)}</h2>
          {month < thisMonth ? (
            <Link href={`/groups/${id}/report?month=${shiftMonth(month, 1)}`} replace className="btn-secondary h-10 w-10 p-0" aria-label="Next month">›</Link>
          ) : (
            <span className="w-10" />
          )}
        </nav>

        <section className="cover bg-cover">
          <div className="text-sm opacity-85">{viewer ? "Your share this month" : "Spent this month"}</div>
          <div className="amount mt-1 text-[40px] font-extrabold leading-none">{m(r.total)}</div>
          <div className="mt-1 text-sm opacity-90">
            {r.count} {r.count === 1 ? "expense" : "expenses"}
          </div>
        </section>

        {r.count === 0 ? (
          <div className="mt-5">
            <EmptyState icon="📭" title="No expenses this month">Use the arrows to look at another month.</EmptyState>
          </div>
        ) : (
          <>
            <Section title="By category">
              <ul className="card space-y-3 p-4">
                {r.categories.map((c) => (
                  <li key={c.key}>
                    <div className="flex justify-between text-[15px]">
                      <span>{c.icon} {c.label}</span>
                      <span className="num font-bold">{m(c.amount)} <span className="font-normal text-slate-500">{c.percent}%</span></span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-credit-600" style={{ width: `${Math.max(2, (c.amount / maxCat) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title={viewer ? "You" : "Each person"} hint={viewer ? "Share: your part of what was bought. Paid: what you paid from your own pocket. Tap for your statement." : "Share: their part of what was bought. Paid: what they paid from their own pocket. Tap a name for their statement."}>
              <div className="card overflow-hidden">
                <table className="w-full text-[15px]">
                  <thead className="bg-paper text-sm text-slate-600">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Person</th>
                      <th className="px-2 py-2 text-right font-semibold">Share</th>
                      <th className="px-4 py-2 text-right font-semibold">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...r.people].sort((a, b) => b.share - a.share).map((p) => (
                      <tr key={p.memberId}>
                        <td className="px-4 py-2.5">
                          <Link href={`/groups/${id}/report/${p.memberId}?period=${month}`} className="font-medium underline decoration-slate-300 underline-offset-4 hover:decoration-credit-700">
                            {name(p.memberId)}
                          </Link>
                        </td>
                        <td className="num px-2 py-2.5 text-right">{m(p.share)}</td>
                        <td className="num px-4 py-2.5 text-right text-slate-600">{m(p.paid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title={viewer ? "Your biggest shares" : "Biggest expenses"}>
              <ul className="card divide-y divide-slate-100">
                {r.top.map((e, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-[15px]">
                    <span className="w-12 shrink-0 text-xs text-slate-500">
                      {e.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{e.description}</span>
                    <span className="num font-semibold">{m(e.amount)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}

        {r.settledCount > 0 && (
          <Section title="Money moved this month">
            <ul className="card divide-y divide-slate-100 text-[15px]">
              {r.settledCount > 0 && (
                <li className="flex justify-between px-4 py-2.5"><span>🤝 {viewer ? "Paid back to or by you" : "Paid back between people"} ({r.settledCount})</span><span className="num">{m(r.settledTotal)}</span></li>
              )}
            </ul>
          </Section>
        )}

        <Section title="To settle up now" hint="Based on all expenses and payments so far, not just this month.">
          {data.transfers.length === 0 ? (
            <EmptyState icon="✅" title={viewer ? "You're settled up" : "Everyone is settled up"} />
          ) : (
            <ul className="card divide-y divide-slate-100">
              {data.transfers.map((t, i) => (
                <li key={i} className="flex justify-between px-4 py-2.5 text-[15px]">
                  <span><strong>{name(t.from)}</strong> <span className="text-slate-400">→</span> <strong>{name(t.to)}</strong></span>
                  <span className="num font-semibold text-credit-700">{m(t.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper to-transparent safe-bottom pt-8">
        <div className="mx-auto max-w-2xl px-4">
          <ShareReport text={text} />
        </div>
      </div>
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className={`${hint ? "mb-1" : "mb-2"} section-title`}>{title}</h2>
      {hint && <p className="mb-2 text-xs text-slate-500">{hint}</p>}
      {children}
    </section>
  );
}
