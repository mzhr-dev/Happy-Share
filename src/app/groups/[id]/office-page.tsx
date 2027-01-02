import { EmptyState } from "@/components/ui";
import { Categories, LedgerBook, MonthCard, MyPayCard, OfficeStart } from "@/components/office/ledger";
import { QuickAdd } from "@/components/office/quick-add";
import { OfficeShell, WaitingNotice } from "@/components/office/shell";
import { MonthNav } from "@/components/month-nav";
import { chatUnread } from "@/lib/chat-data";
import { db } from "@/lib/db";
import { ledgerText } from "@/lib/office";
import { loadLedger } from "@/lib/office-data";
import { monthLabel } from "@/lib/report";
import { canManage, needsApproval } from "@/lib/roles";
import type { requireMembership } from "@/lib/access";
import { ShareReport } from "./report/share";
import { SentNotice } from "./sent-notice";

type Membership = Awaited<ReturnType<typeof requireMembership>>;

/** An office's home: its ledger for a month. Staff see their own pay and the lines that involve them. */
export async function OfficePage({ member: me, group, month, sent }: Pick<Membership, "member" | "group"> & { month?: string; sent?: boolean }) {
  const id = group.id;
  const manages = canManage(me.role);
  const [l, waiting, unread] = await Promise.all([
    loadLedger(group, me, month),
    db.changeRequest.count({ where: { groupId: id, status: "pending", ...(manages ? {} : { memberId: me.id }) } }),
    chatUnread(id, me.id),
  ]);
  // Nothing written down yet: show how to start instead of a page of zeros.
  const starting = l.fresh && manages && l.month === l.thisMonth;
  const today = new Date().toISOString().slice(0, 10);
  const lines = l.days.reduce((a, d) => a + d.rows.length, 0);
  const actions = [
    { href: `/groups/${id}/expenses/new`, label: "Expense" },
    ...(manages || l.mine?.percent != null ? [{ href: `/groups/${id}/income/new`, label: "Income" }] : []),
  ];
  return (
    <OfficeShell id={id} group={group} me={me} tab="ledger" manages={manages} unread={unread} waiting={waiting} actions={actions} oldBalances={l.oldBalances}>
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-5 sm:px-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10 lg:pt-8">
        {(sent || (manages && waiting > 0)) && <div className="lg:col-span-2">{sent ? <SentNotice href={`/groups/${id}/approvals`} /> : <WaitingNotice id={id} waiting={waiting} />}</div>}
        {!starting && <aside className="space-y-6 lg:sticky lg:top-36 lg:order-2">
          <div>
            <MonthNav path={`/groups/${id}`} month={l.month} thisMonth={l.thisMonth} />
            {manages ? <MonthCard l={l} /> : <MyPayCard l={l} id={id} />}
          </div>
          <div className="hidden space-y-6 lg:block">
            <Categories l={l} />
            {manages && lines > 0 && <ShareReport text={ledgerText(l)} />}
          </div>
        </aside>}
        <div className={starting ? "space-y-5" : "mt-5 space-y-5 lg:order-1 lg:mt-0"}>
          {starting && <OfficeStart id={id} l={l} />}
          {l.month === l.thisMonth && <QuickAdd key={`${lines}-${waiting}`} groupId={id} meId={me.id} currency={l.currency} approval={needsApproval(group, me.role)} />}
          {lines > 0 ? (
            <LedgerBook l={l} today={today} id={id} />
          ) : starting ? null : (
            <EmptyState icon="📒" title={`Nothing in ${monthLabel(l.month)} yet`}>
              {manages ? "Income, expenses and pay show up here, day by day." : "Expenses you added, income you brought in and money you got show up here. Only managers see the whole book."}
            </EmptyState>
          )}
          <div className="space-y-5 lg:hidden">
            <Categories l={l} />
            {manages && lines > 0 && <ShareReport text={ledgerText(l)} />}
          </div>
        </div>
      </main>
    </OfficeShell>
  );
}
