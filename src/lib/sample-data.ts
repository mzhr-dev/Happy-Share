import "server-only";
import { randomBytes } from "crypto";
import { db } from "./db";
import { atNoonUTC, nextOccurrence } from "./schedule";
import { computeSplit } from "./split";

// Rough size of one US dollar in each currency, so sample amounts look normal.
const SCALE: Record<string, number> = {
  INR: 85, PKR: 280, BDT: 120, AED: 4, SAR: 4, TRY: 40, ZAR: 18, NGN: 1500, KES: 130,
  BRL: 5.5, MXN: 18, PHP: 58, MYR: 4.5,
};

/**
 * Two sample groups full of realistic expenses, payments and repeating bills,
 * so a new person (or an app reviewer) can try every part of Paynest.
 * Everyone except the signed-in person is a made-up name with no account.
 */
export async function createSampleGroups(user: { id: string; name: string }, currency: string) {
  const scale = SCALE[currency] ?? 1;
  // dollars -> minor units in this currency (whole units for big currencies)
  const money = (usd: number) => (scale >= 10 ? Math.round(usd * scale) * 100 : Math.round(usd * scale * 100));
  const now = new Date();
  const day = (offset: number) => atNoonUTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset);

  async function group(name: string, people: string[]) {
    const g = await db.group.create({
      data: {
        name,
        currency,
        inviteCode: randomBytes(6).toString("base64url"),
        members: { create: [{ name: user.name, userId: user.id, role: "admin" }, ...people.map((p) => ({ name: p }))] },
      },
      include: { members: { orderBy: { createdAt: "asc" } } },
    });
    // members[0] is me; the rest follow in the order given (same createdAt, so sort by name list)
    const me = g.members.find((m) => m.userId === user.id)!;
    const byName = Object.fromEntries(g.members.filter((m) => m.id !== me.id).map((m) => [m.name, m.id]));
    return { id: g.id, me: me.id, ...byName } as { id: string; me: string } & Record<string, string>;
  }

  type Item = {
    what: string; usd: number; category: string; on: number;
    paidBy: [string, number][]; // [memberId, dollars]
    between: string[];
    exact?: number[]; // dollars per person, same order as `between`
  };
  async function expense(groupId: string, it: Item, billId?: string) {
    const total = money(it.usd);
    const split = it.exact
      ? computeSplit(total, "exact", it.between.map((id, i) => ({ memberId: id, value: money(it.exact![i]) })))
      : computeSplit(total, "equal", it.between.map((id) => ({ memberId: id, value: 1 })));
    if (!split.ok) throw new Error(split.error);
    const paid = it.paidBy.map(([id, usd]) => ({ memberId: id, amount: money(usd) }));
    paid[0].amount += total - paid.reduce((a, p) => a + p.amount, 0); // rounding goes to the first payer
    return db.expense.create({
      data: {
        groupId, description: it.what, amount: total, category: it.category, date: day(it.on),
        splitType: it.exact ? "exact" : "equal", createdById: user.id, recurringBillId: billId,
        payers: { create: paid }, splits: { create: split.splits },
      },
    });
  }
  async function repeating(groupId: string, it: Item, frequency: "weekly" | "monthly", next: Date) {
    const total = money(it.usd);
    const split = computeSplit(total, "equal", it.between.map((id) => ({ memberId: id, value: 1 })));
    if (!split.ok) throw new Error(split.error);
    const bill = await db.recurringBill.create({
      data: {
        groupId, description: it.what, amount: total, category: it.category, splitType: "equal", frequency,
        dayOfMonth: frequency === "monthly" ? day(it.on).getUTCDate() : null, nextDate: next,
        payers: [{ memberId: it.paidBy[0][0], amount: total }], splits: split.splits, createdById: user.id,
      },
    });
    await expense(groupId, it, bill.id);
  }
  const pay = (groupId: string, from: string, to: string, usd: number, on: number, note?: string) =>
    db.settlement.create({ data: { groupId, fromMemberId: from, toMemberId: to, amount: money(usd), date: day(on), note, createdById: user.id } });

  // ---- Flat: a busy shared home over the last six weeks ----
  const f = await group("Sample: Flat 4B", ["Maya", "Leo", "Priya"]);
  const all = [f.me, f.Maya, f.Leo, f.Priya];
  const items: Item[] = [
    { what: "Rent (last month)", usd: 2400, category: "rent", on: -38, paidBy: [[f.me, 2400]], between: all },
    { what: "New sofa", usd: 450, category: "shopping", on: -30, paidBy: [[f.me, 300], [f.Leo, 150]], between: all },
    { what: "Electricity bill", usd: 92.4, category: "utilities", on: -25, paidBy: [[f.Maya, 92.4]], between: all },
    { what: "Groceries", usd: 86.4, category: "food", on: -18, paidBy: [[f.Leo, 86.4]], between: all },
    { what: "Birthday dinner", usd: 120, category: "entertainment", on: -12, paidBy: [[f.Priya, 120]], between: all, exact: [40, 30, 30, 20] },
    { what: "Rent", usd: 2400, category: "rent", on: -8, paidBy: [[f.me, 2400]], between: all },
    { what: "Groceries", usd: 64.1, category: "food", on: -6, paidBy: [[f.me, 64.1]], between: all },
    { what: "Taxi from the airport", usd: 38, category: "transport", on: -3, paidBy: [[f.Maya, 38]], between: [f.me, f.Maya] },
  ];
  for (const it of items) await expense(f.id, it);
  const wifi: Item = { what: "Home wifi", usd: 45, category: "internet", on: -5, paidBy: [[f.me, 45]], between: all };
  await repeating(f.id, wifi, "monthly", nextOccurrence(day(-5), "monthly", day(-5).getUTCDate()));
  // Due today, so it adds itself the first time the group is opened.
  const cleaner: Item = { what: "Cleaner", usd: 60, category: "utilities", on: -7, paidBy: [[f.Priya, 60]], between: all };
  await repeating(f.id, cleaner, "weekly", day(0));
  await pay(f.id, f.Leo, f.me, 200, -2, "Bank transfer");
  await pay(f.id, f.Maya, f.Priya, 30, -9);

  // ---- Trip: a short one where I owe a little ----
  const t = await group("Sample: Weekend trip", ["Omar", "Lena"]);
  const trip = [t.me, t.Omar, t.Lena];
  for (const it of [
    { what: "Cabin for two nights", usd: 360, category: "rent", on: -15, paidBy: [[t.Omar, 360]], between: trip },
    { what: "Fuel", usd: 75, category: "transport", on: -15, paidBy: [[t.Lena, 75]], between: trip },
    { what: "Breakfast", usd: 42, category: "food", on: -14, paidBy: [[t.me, 42]], between: trip },
    { what: "Kayak hire", usd: 90, category: "entertainment", on: -14, paidBy: [[t.Omar, 90]], between: [t.me, t.Omar] },
  ] as Item[]) await expense(t.id, it);

  for (const id of [f.id, t.id]) {
    await db.activity.create({ data: { groupId: id, userId: user.id, actorName: user.name, message: "added sample data to try Paynest" } });
  }
  return f.id;
}
