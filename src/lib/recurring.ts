import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { formatMoney } from "./money";
import { billNeeds, billPeople } from "./privacy";
import { isDue, nextOccurrence, type Frequency } from "./schedule";

export type BillPayer = { memberId: string; amount: number };
export type BillSplit = { memberId: string; amount: number; input: number | null };

const MAX_CATCH_UP = 24; // never add more than this many copies of one bill at once

/**
 * Add a copy of every repeating bill that has come due in these groups.
 * Runs when someone opens a group or their group list, so there is no
 * scheduler to set up. Safe to run twice at the same moment: each copy is
 * claimed by moving the bill's next date, and a date can only be added once.
 */
export async function addDueBills(groupIds: string[]) {
  if (groupIds.length === 0) return;
  const soon = new Date(Date.now() + 12 * 60 * 60 * 1000);
  const bills = await db.recurringBill.findMany({
    where: { groupId: { in: groupIds }, active: true, nextDate: { lte: soon } },
    include: { group: { select: { currency: true, kind: true } } },
  });

  for (const bill of bills) {
    const payers = bill.payers as BillPayer[];
    const splits = bill.splits as BillSplit[];
    const staff = bill.staffShares as BillPayer[];
    const ids = billNeeds(bill.group.kind, bill);
    const people = billPeople(bill);
    const activeCount = await db.member.count({ where: { id: { in: ids }, groupId: bill.groupId, active: true } });

    // Someone in this bill has left the group, or it was paid from the removed group fund:
    // pause it so nobody is charged by mistake.
    if (activeCount !== ids.length || bill.fromFund) {
      const why = bill.fromFund ? "the group fund was removed from Paynest" : "someone in it left the group";
      const paused = await db.recurringBill.updateMany({ where: { id: bill.id, active: true }, data: { active: false } });
      if (paused.count)
        await db.activity.create({
          data: { groupId: bill.groupId, actorName: "Paynest", message: `paused the repeating bill "${bill.description}" because ${why}`, kind: "bill", memberIds: people },
        });
      continue;
    }

    let date = bill.nextDate;
    for (let i = 0; i < MAX_CATCH_UP && isDue(date); i++) {
      const next = nextOccurrence(date, bill.frequency as Frequency, bill.dayOfMonth);
      try {
        const added = await db.$transaction(async (tx) => {
          const claim = await tx.recurringBill.updateMany({
            where: { id: bill.id, active: true, nextDate: date },
            data: { nextDate: next },
          });
          if (claim.count === 0) return false; // someone else just added it
          const expense = await tx.expense.create({
            data: {
              groupId: bill.groupId,
              recurringBillId: bill.id,
              description: bill.description,
              amount: bill.amount,
              category: bill.category,
              splitType: bill.splitType,
              fromFund: bill.fromFund,
              date,
              createdById: bill.createdById,
              payers: { create: payers.map((p) => ({ memberId: p.memberId, amount: p.amount })) },
              splits: { create: splits.map((s) => ({ memberId: s.memberId, amount: s.amount, input: s.input })) },
              ownMoney: bill.ownMoney,
              staffPercent: bill.staffPercent,
              staffShares: { create: staff.map((s) => ({ memberId: s.memberId, amount: s.amount })) },
            },
          });
          await tx.activity.create({
            data: {
              groupId: bill.groupId,
              actorName: "Paynest",
              message: `added the repeating bill "${bill.description}" for ${formatMoney(bill.amount, bill.group.currency)}`,
              kind: "bill",
              memberIds: people,
              expenseId: expense.id,
            },
          });
          return true;
        });
        if (!added) break;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") break; // already added
        throw e;
      }
      date = next;
    }
  }
}
