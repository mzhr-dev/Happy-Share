import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { StatementReceipt } from "@/components/statement-receipt";
import { requireMembership } from "@/lib/access";
import { viewerOf } from "@/lib/privacy";
import { monthKey, shiftMonth } from "@/lib/report";
import { parsePeriod, periodLabel, statementText } from "@/lib/statement";
import { loadStatement } from "@/lib/statement-data";
import { StatementActions } from "./actions";
import { PersonPicker } from "./picker";

export const metadata = { title: "Statement" };

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; memberId: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { id, memberId } = await params;
  const { group, member: me } = await requireMembership(id);
  const thisMonth = monthKey(new Date());
  const period = parsePeriod((await searchParams).period, thisMonth);
  const data = await loadStatement(group, memberId, period, viewerOf(me));
  if (!data) notFound();
  const s = data.statement;
  const href = (p: string, who = memberId) => `/groups/${id}/report/${who}?period=${p}`;
  const month = period === "all" ? thisMonth : period;

  return (
    <>
      <PageHeader title="Statement" back={group.kind === "office" ? `/groups/${id}/salary/${memberId}` : `/groups/${id}?tab=balances`} subtitle={group.name} />
      <main className="mx-auto max-w-md px-4 pb-40 pt-4">
        {data.people.length > 1 && <PersonPicker
          value={memberId}
          people={data.people.map((p) => ({ ...p, name: p.id === me.id ? `${p.name} (you)` : p.name }))}
          hrefs={Object.fromEntries(data.people.map((p) => [p.id, href(period, p.id)]))}
        />}

        <div className="mt-3 grid grid-cols-2 rounded-full bg-slate-100 p-1 text-[14px] font-semibold">
          <Link replace href={href(month)} className={`rounded-full py-2 text-center transition ${period !== "all" ? "bg-sheet text-ink shadow-[0_1px_3px_rgb(15_36_18/0.12)] dark:bg-slate-300" : "text-slate-500 hover:text-ink"}`}>
            One month
          </Link>
          <Link replace href={href("all")} className={`rounded-full py-2 text-center transition ${period === "all" ? "bg-sheet text-ink shadow-[0_1px_3px_rgb(15_36_18/0.12)] dark:bg-slate-300" : "text-slate-500 hover:text-ink"}`}>
            All time
          </Link>
        </div>

        {period !== "all" && (
          <nav className="mt-3 flex items-center justify-between">
            <Link replace href={href(shiftMonth(period, -1))} className="btn-secondary h-10 w-10 p-0" aria-label="Previous month">‹</Link>
            <h2 className="text-lg font-semibold">{periodLabel(period)}</h2>
            {period < thisMonth ? (
              <Link replace href={href(shiftMonth(period, 1))} className="btn-secondary h-10 w-10 p-0" aria-label="Next month">›</Link>
            ) : (
              <span className="w-10" />
            )}
          </nav>
        )}

        <div className="mt-6" key={`${memberId}-${period}`}>
          <StatementReceipt s={s} />
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper to-transparent safe-bottom pt-8">
        <div className="mx-auto max-w-md px-4 pb-3">
          <StatementActions
            key={`${memberId}-${period}`}
            text={statementText(s)}
            fileName={`${s.memberName.replace(/[^\p{L}\p{N} ]+/gu, "").trim() || "Member"} statement ${s.periodLabel}.png`}
            card={<StatementReceipt s={s} print={false} />}
          />
        </div>
      </div>
    </>
  );
}
