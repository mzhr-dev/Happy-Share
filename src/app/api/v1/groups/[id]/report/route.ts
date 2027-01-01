import { apiMembership, json } from "@/lib/api";
import { db } from "@/lib/db";
import { loadGroupSummary } from "@/lib/group-data";
import { expenseWhere, ownParts, paymentWhere, viewerOf } from "@/lib/privacy";
import { buildMonthReport, monthKey, parseMonth, reportText, shiftMonth } from "@/lib/report";

export const dynamic = "force-dynamic";

/** One month's report, as on the website's Monthly report page. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    const { group, member } = await apiMembership(id);
    const viewer = viewerOf(member);
    const thisMonth = monthKey(new Date());
    const requested = parseMonth(new URL(req.url).searchParams.get("month") ?? undefined);
    const month = requested && requested <= thisMonth ? requested : thisMonth;
    const start = new Date(`${month}-01T00:00:00Z`);
    const end = new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`);
    const inMonth = { groupId: id, date: { gte: start, lt: end } };
    const [data, expenses, settlements] = await Promise.all([
      loadGroupSummary(id, viewer),
      db.expense.findMany({ where: { ...inMonth, ...expenseWhere(viewer) }, include: { payers: true, splits: true } }),
      db.settlement.findMany({ where: { ...inMonth, ...paymentWhere(viewer) }, select: { date: true, amount: true } }),
    ]);
    const r = buildMonthReport(month, data.members.map((x) => x.id), ownParts(expenses, viewer), settlements);
    const text = reportText(r, {
      groupName: group.name,
      currency: group.currency,
      nameOf: (mid) => data.nameOf.get(mid) ?? "Someone",
      own: !!viewer,
      transfers: data.transfers,
      link: `https://happy-share-smoky.vercel.app/groups/${id}`,
    });
    return {
      month,
      thisMonth,
      own: !!viewer,
      report: { ...r, top: r.top.map((e) => ({ description: e.description, amount: e.amount, date: e.date.toISOString() })) },
      transfers: data.transfers,
      names: Object.fromEntries(data.nameOf),
      text,
    };
  });
}
