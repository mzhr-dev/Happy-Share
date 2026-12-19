import { apiMembership, json } from "@/lib/api";
import { db } from "@/lib/db";
import { addDueBills, type BillPayer, type BillSplit } from "@/lib/recurring";

export const dynamic = "force-dynamic";

/** The group's repeating bills. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    await apiMembership(id);
    await addDueBills([id]);
    const bills = await db.recurringBill.findMany({ where: { groupId: id }, orderBy: [{ active: "desc" }, { nextDate: "asc" }] });
    return {
      bills: bills.map((b) => ({
        id: b.id,
        description: b.description,
        amount: b.amount,
        category: b.category,
        frequency: b.frequency,
        dayOfMonth: b.dayOfMonth,
        nextDate: b.nextDate.toISOString(),
        active: b.active,
        payers: (b.payers as BillPayer[]).map((p) => p.memberId),
        splits: (b.splits as BillSplit[]).map((s) => s.memberId),
      })),
    };
  });
}
