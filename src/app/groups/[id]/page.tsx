import Link from "next/link";
import { deleteFundEntry } from "@/app/actions/fund";
import { deleteSettlement } from "@/app/actions/settlements";
import { Avatar, Balance, EmptyState, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { requireMembership } from "@/lib/access";
import { categoryOf } from "@/lib/categories";
import { loadGroupData } from "@/lib/group-data";
import { formatMoney, toMajorString } from "@/lib/money";

type Tab = "expenses" | "balances" | "payments" | "fund";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { group } = await requireMembership((await params).id);
  return { title: group.name };
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab: Tab = sp.tab === "balances" || sp.tab === "payments" || sp.tab === "fund" ? sp.tab : "expenses";
  const { member: me, group } = await requireMembership(id);
  const data = await loadGroupData(id);
  const cur = group.currency;
  const myBalance = data.balances.get(me.id) ?? 0;
  const name = (mid: string) => (mid === me.id ? "You" : data.nameOf.get(mid) ?? "Someone");
  const activeCount = data.members.filter((m) => m.active).length;

  return (
    <>
      <PageHeader
        title={group.name}
        back="/groups"
        subtitle={`${activeCount} ${activeCount === 1 ? "person" : "people"} · ${formatMoney(data.totalSpent, cur)} spent in total`}
        right={
          <Link href={`/groups/${id}/settings`} className="btn-secondary px-3 py-2 text-sm" aria-label="Group settings and members">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
            People
          </Link>
        }
      />
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-4">
        {/* Your position */}
        <section className={`rounded-2xl p-5 text-white shadow-sm ${myBalance < 0 ? "bg-rose-700" : "bg-emerald-700"}`}>
          <div className="text-sm opacity-85">
            {myBalance > 0 ? "Overall, you get back" : myBalance < 0 ? "Overall, you owe" : "You are all settled up"}
          </div>
          <div className="num mt-1 text-3xl font-extrabold tracking-tight">{formatMoney(Math.abs(myBalance), cur)}</div>
          {data.transfers.some((t) => t.from === me.id || t.to === me.id) && (
            <ul className="mt-3 space-y-1 text-sm opacity-95">
              {data.transfers
                .filter((t) => t.from === me.id || t.to === me.id)
                .map((t, i) => (
                  <li key={i}>
                    {t.from === me.id ? `Pay ${name(t.to)}` : `${name(t.from)} pays you`}{" "}
                    <span className="num font-semibold">{formatMoney(t.amount, cur)}</span>
                  </li>
                ))}
            </ul>
          )}
        </section>

        {/* Tabs */}
        <nav className="mt-5 grid grid-cols-4 gap-1 rounded-xl bg-stone-200/70 p-1 text-sm font-semibold">
          {(["expenses", "balances", "payments", "fund"] as Tab[]).map((t) => (
            <Link
              key={t}
              href={`/groups/${id}?tab=${t}`}
              replace
              className={`rounded-lg py-2 text-center capitalize transition ${tab === t ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"}`}
            >
              {t === "balances" ? "Balances" : t === "payments" ? "Payments" : t === "fund" ? "Fund" : "Expenses"}
            </Link>
          ))}
        </nav>

        <div className="mt-4">
          {tab === "expenses" && (
            data.expenses.length === 0 ? (
              <EmptyState icon="🧾" title="No expenses yet">Tap “Add expense” when someone pays for something shared.</EmptyState>
            ) : (
              <ExpenseList data={data} meId={me.id} groupId={id} cur={cur} />
            )
          )}

          {tab === "balances" && (
            <div className="space-y-6">
              <section>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Who owes what</h2>
                <ul className="card divide-y divide-stone-100">
                  {data.members
                    .filter((m) => m.active || (data.balances.get(m.id) ?? 0) !== 0)
                    .sort((a, b) => (data.balances.get(b.id) ?? 0) - (data.balances.get(a.id) ?? 0))
                    .map((m) => {
                      const b = data.balances.get(m.id) ?? 0;
                      return (
                        <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                          <Avatar name={m.name} id={m.id} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">{m.name}{m.id === me.id && <span className="text-stone-400"> (you)</span>}</div>
                            <div className="text-xs text-stone-500">{b > 0 ? "gets back" : b < 0 ? "owes" : "settled up"}</div>
                          </div>
                          <Balance amount={b} currency={cur} />
                        </li>
                      );
                    })}
                </ul>
              </section>
              <section>
                <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-stone-500">Suggested payments</h2>
                <p className="mb-2 text-xs text-stone-500">The fewest payments that settle everyone. Tap “Mark paid” once the money is handed over.</p>
                {data.transfers.length === 0 ? (
                  <EmptyState icon="✅" title="Everyone is settled up" />
                ) : (
                  <ul className="card divide-y divide-stone-100">
                    {data.transfers.map((t, i) => {
                      const mine = t.from === me.id || t.to === me.id;
                      return (
                        <li key={i} className={`flex items-center gap-3 px-4 py-3 ${mine ? "bg-amber-50/60" : ""}`}>
                          <div className="min-w-0 flex-1 text-[15px]">
                            <span className="font-semibold">{name(t.from)}</span>
                            <span className="text-stone-400"> → </span>
                            <span className="font-semibold">{name(t.to)}</span>
                            <div className="num text-sm font-semibold text-emerald-700">{formatMoney(t.amount, cur)}</div>
                          </div>
                          <Link
                            href={`/groups/${id}/settle?from=${t.from}&to=${t.to}&amount=${toMajorString(t.amount)}`}
                            className="btn-secondary px-3 py-1.5 text-sm"
                          >
                            Mark paid
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}

          {tab === "fund" && <FundTab data={data} meId={me.id} groupId={id} cur={cur} />}

          {tab === "payments" && (
            data.settlements.length === 0 ? (
              <EmptyState icon="🤝" title="No payments recorded yet">
                When someone pays back money, record it with “Settle up” so balances stay correct.
              </EmptyState>
            ) : (
              <ul className="card divide-y divide-stone-100">
                {data.settlements.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="text-xl">🤝</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px]">
                        <span className="font-semibold">{name(s.fromMemberId)}</span> paid{" "}
                        <span className="font-semibold">{name(s.toMemberId)}</span>
                      </div>
                      <div className="text-xs text-stone-500">
                        {fmtDate(s.date)}{s.note ? ` · ${s.note}` : ""}
                      </div>
                    </div>
                    <span className="num font-semibold">{formatMoney(s.amount, cur)}</span>
                    <ConfirmButton
                      action={deleteSettlement.bind(null, id, s.id)}
                      message="Delete this payment? Balances will change back."
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-700"
                      label="Delete payment"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            )
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-medium text-stone-500">
          <Link href={`/groups/${id}/report`} className="underline-offset-4 hover:underline">
            📊 Monthly report
          </Link>
          <Link href={`/groups/${id}/recurring`} className="underline-offset-4 hover:underline">
            🔁 Repeating bills{data.repeatingCount > 0 ? ` (${data.repeatingCount})` : ""}
          </Link>
          <Link href={`/groups/${id}/activity`} className="underline-offset-4 hover:underline">
            View change history
          </Link>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#f5f3ee] via-[#f5f3ee] to-transparent pb-5 pt-8">
        <div className="mx-auto grid max-w-2xl grid-cols-[1fr_2fr] gap-3 px-4">
          <Link href={`/groups/${id}/settle`} className="btn-secondary py-3.5 text-base shadow-lg">Settle up</Link>
          <Link href={`/groups/${id}/expenses/new`} className="btn-primary py-3.5 text-base shadow-lg">+ Add expense</Link>
        </div>
      </div>
    </>
  );
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function ExpenseList({
  data,
  meId,
  groupId,
  cur,
}: {
  data: Awaited<ReturnType<typeof loadGroupData>>;
  meId: string;
  groupId: string;
  cur: string;
}) {
  const byMonth = new Map<string, typeof data.expenses>();
  for (const e of data.expenses) {
    const key = e.date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    byMonth.set(key, [...(byMonth.get(key) ?? []), e]);
  }
  const name = (mid: string) => (mid === meId ? "You" : data.nameOf.get(mid) ?? "Someone");
  return (
    <div className="space-y-5">
      {[...byMonth].map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{month}</h2>
          <ul className="card divide-y divide-stone-100">
            {list.map((e) => {
              const paid = e.payers.find((p) => p.memberId === meId)?.amount ?? 0;
              const share = e.splits.find((s) => s.memberId === meId)?.amount ?? 0;
              const net = paid - share;
              const payerText = e.fromFund
                ? "💰 From the fund"
                : e.payers.length === 1
                  ? `${name(e.payers[0].memberId)} paid`
                  : `${e.payers.length} people paid`;
              return (
                <li key={e.id}>
                  <Link href={`/groups/${groupId}/expenses/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                    <div className="flex w-10 shrink-0 flex-col items-center text-stone-500">
                      <span className="text-[11px] uppercase">{e.date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>
                      <span className="text-lg font-semibold leading-none text-stone-800">{e.date.getUTCDate()}</span>
                    </div>
                    <span className="text-xl">{categoryOf(e.category).icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">
                        {e.recurringBillId && <span title="Repeating bill" aria-label="Repeating bill">🔁 </span>}
                        {e.description}
                      </div>
                      <div className="text-xs text-stone-500">
                        {payerText} <span className="num">{formatMoney(e.amount, cur)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      {paid === 0 && share === 0 ? (
                        <div className="text-xs text-stone-400">not involved</div>
                      ) : e.fromFund ? (
                        <>
                          <div className="text-[11px] text-stone-500">your share</div>
                          <div className="num text-sm font-semibold text-stone-700">{formatMoney(share, cur)}</div>
                        </>
                      ) : (
                        <>
                          <div className="text-[11px] text-stone-500">{net >= 0 ? "you lent" : "you borrowed"}</div>
                          <div className={`num text-sm font-semibold ${net >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                            {formatMoney(Math.abs(net), cur)}
                          </div>
                        </>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function FundTab({
  data,
  meId,
  groupId,
  cur,
}: {
  data: Awaited<ReturnType<typeof loadGroupData>>;
  meId: string;
  groupId: string;
  cur: string;
}) {
  const { fund } = data;
  const name = (mid: string) => (mid === meId ? "You" : data.nameOf.get(mid) ?? "Someone");
  const putIn = new Map<string, number>();
  for (const f of data.fundEntries) putIn.set(f.memberId, (putIn.get(f.memberId) ?? 0) + f.amount);
  const used = new Map<string, number>();
  for (const e of data.expenses)
    if (e.fromFund) for (const s of e.splits) used.set(s.memberId, (used.get(s.memberId) ?? 0) + s.amount);
  const people = data.members.filter((m) => m.active || (fund.positions.get(m.id) ?? 0) !== 0);
  const started = data.fundEntries.length > 0 || data.expenses.some((e) => e.fromFund);

  return (
    <div className="space-y-6">
      <section className={`card p-5 ${fund.left < 0 ? "border-amber-300 bg-amber-50" : ""}`}>
        <div className="text-sm text-stone-600">{fund.left < 0 ? "The fund is short by" : "Money in the fund"}</div>
        <div className={`num mt-1 text-3xl font-extrabold tracking-tight ${fund.left < 0 ? "text-amber-800" : "text-emerald-800"}`}>
          {formatMoney(Math.abs(fund.left), cur)}
        </div>
        <div className="mt-1 text-xs text-stone-500">
          {formatMoney(fund.putIn, cur)} put in · {formatMoney(fund.spent, cur)} spent
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href={`/groups/${groupId}/fund/new?dir=in`} className="btn-primary py-2.5">+ Add money</Link>
          <Link href={`/groups/${groupId}/fund/new?dir=out`} className="btn-secondary py-2.5">Take money out</Link>
        </div>
      </section>

      {!started ? (
        <EmptyState icon="💰" title="No group fund yet">
          Everyone puts money in (say Rs 5,000 each month). Then, when adding an expense, choose <strong>Paid from → Group fund</strong>.
          Each person&apos;s share comes out of the money they put in.
        </EmptyState>
      ) : (
        <>
          <section>
            <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-stone-500">Each person</h2>
            <p className="mb-2 text-xs text-stone-500">What they put in, minus their share of what the fund paid for.</p>
            <ul className="card divide-y divide-stone-100">
              {people
                .sort((a, b) => (fund.positions.get(a.id) ?? 0) - (fund.positions.get(b.id) ?? 0))
                .map((m) => {
                  const pos = fund.positions.get(m.id) ?? 0;
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                      <Avatar name={m.name} id={m.id} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{m.name}{m.id === meId && <span className="text-stone-400"> (you)</span>}</div>
                        <div className="text-xs text-stone-500">
                          put in {formatMoney(putIn.get(m.id) ?? 0, cur)} · used {formatMoney(used.get(m.id) ?? 0, cur)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-stone-500">{pos > 0 ? "has left" : pos < 0 ? "should add" : "even"}</div>
                        <div className={`num text-sm font-semibold ${pos < 0 ? "text-amber-700" : "text-emerald-700"}`}>
                          {formatMoney(Math.abs(pos), cur)}
                        </div>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Money in and out</h2>
            {data.fundEntries.length === 0 ? (
              <EmptyState icon="🪙" title="Nobody has added money yet" />
            ) : (
              <ul className="card divide-y divide-stone-100">
                {data.fundEntries.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="text-xl">{f.amount > 0 ? "📥" : "📤"}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px]">
                        <span className="font-semibold">{name(f.memberId)}</span> {f.amount > 0 ? "added money" : "took money out"}
                      </div>
                      <div className="text-xs text-stone-500">{fmtDate(f.date)}{f.note ? ` · ${f.note}` : ""}</div>
                    </div>
                    <span className={`num font-semibold ${f.amount > 0 ? "text-emerald-700" : "text-stone-700"}`}>
                      {f.amount > 0 ? "+" : "−"}{formatMoney(Math.abs(f.amount), cur)}
                    </span>
                    <ConfirmButton
                      action={deleteFundEntry.bind(null, groupId, f.id)}
                      message="Delete this fund entry?"
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-700"
                      label="Delete fund entry"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-stone-500">Things paid from the fund are in the Expenses tab, marked 💰.</p>
          </section>
        </>
      )}
    </div>
  );
}
