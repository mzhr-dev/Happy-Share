import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { canManage } from "./roles";

/**
 * Who may see what in a group. Admins and managers see everything. Members see
 * only what involves them: expenses they paid, share or added, their own
 * payments, balance, salary and requests. (An admin can open expenses up to
 * everyone in Group settings; salaries always stay private.)
 *
 * Every page, API route and chat entry filters through here, on the server,
 * so other people's figures are never sent to a member's phone at all.
 */

/** null: sees everything. Otherwise: only what involves this person. */
export type Viewer = { memberId: string; userId: string } | null;

type Me = { id: string; role: string; userId: string | null; group: { membersSeeAll: boolean } };

export const viewerOf = (me: Me): Viewer => (canManage(me.role) || me.group.membersSeeAll ? null : { memberId: me.id, userId: me.userId ?? "" });
/** The same for salaries, which the "members see everything" setting doesn't open up. */
export const strictViewerOf = (me: Me): Viewer => (canManage(me.role) ? null : { memberId: me.id, userId: me.userId ?? "" });

export const expenseWhere = (v: Viewer): Prisma.ExpenseWhereInput =>
  v ? { OR: [{ payers: { some: { memberId: v.memberId } } }, { splits: { some: { memberId: v.memberId } } }, { staffShares: { some: { memberId: v.memberId } } }, { createdById: v.userId }] } : {};

export const paymentWhere = (v: Viewer): Prisma.SettlementWhereInput =>
  v ? { OR: [{ fromMemberId: v.memberId }, { toMemberId: v.memberId }, { createdById: v.userId }] } : {};

/** History and chat entries: salary ones stay strict even when members may see everything else. */
export function activityWhere(me: Me): Prisma.ActivityWhereInput {
  if (canManage(me.role)) return {};
  const own: Prisma.ActivityWhereInput[] = [{ forAll: true }, { memberIds: { has: me.id } }, ...(me.userId ? [{ userId: me.userId }] : [])];
  // Entries from before this existed don't say who they involve, so only the person who made them sees them.
  if (me.group.membersSeeAll) own.push({ kind: { in: ["expense", "payment", "bill", "budget"] } });
  return { OR: own };
}

/** Takes other people's amounts out of an expense, keeping what the list shows: who paid, the total, and my part. */
export function trimExpense<E extends { payers: { memberId: string; amount: number }[]; splits: { memberId: string; amount: number }[] }>(e: E, v: Viewer): E {
  if (!v) return e;
  const many = e.payers.length > 1;
  return {
    ...e,
    payers: e.payers.map((p) => (many && p.memberId !== v.memberId ? { ...p, amount: 0 } : p)),
    splits: e.splits.filter((s) => s.memberId === v.memberId),
  };
}

/** Whether this person may change or delete an expense: admins and managers any, members the ones they added. */
export const canChangeExpense = (role: string, userId: string, e: { createdById: string }) => canManage(role) || e.createdById === userId;
export const canChangePayment = (me: { id: string; role: string }, userId: string, s: { createdById: string; fromMemberId: string; toMemberId: string }) =>
  canManage(me.role) || s.createdById === userId || s.fromMemberId === me.id || s.toMemberId === me.id;

/** The lines of a receipt. Someone who only shares in it sees their own part, and the rest added together. */
export function receiptLines(
  e: { createdById: string; payers: { memberId: string; amount: number; member: { name: string } }[]; splits: { memberId: string; amount: number; member: { name: string } }[] },
  me: Me,
) {
  const v = viewerOf(me);
  const you = (id: string, name: string) => (id === me.id ? `${name} (you)` : name);
  const shares = [...e.splits].sort((a, b) => b.amount - a.amount);
  if (!v || e.createdById === v.userId)
    return {
      payers: e.payers.map((p) => ({ name: you(p.memberId, p.member.name), amount: p.amount })),
      shares: shares.map((s) => ({ name: you(s.memberId, s.member.name), amount: s.amount, isMe: s.memberId === me.id })),
    };
  const sum = (rows: { amount: number }[]) => rows.reduce((a, r) => a + r.amount, 0);
  const join = (names: string[]) => (names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and "));
  const myPay = e.payers.filter((p) => p.memberId === me.id);
  const otherPay = e.payers.filter((p) => p.memberId !== me.id);
  const mine = shares.filter((s) => s.memberId === me.id);
  const rest = shares.filter((s) => s.memberId !== me.id);
  return {
    payers: [
      ...myPay.map((p) => ({ name: you(p.memberId, p.member.name), amount: p.amount })),
      ...(otherPay.length ? [{ name: join(otherPay.map((p) => p.member.name)), amount: sum(otherPay) }] : []),
    ],
    shares: [
      ...mine.map((s) => ({ name: you(s.memberId, s.member.name), amount: s.amount, isMe: true })),
      ...(rest.length ? [{ name: rest.length === 1 ? "1 other person" : `${rest.length} other people`, amount: sum(rest), isMe: false }] : []),
    ],
  };
}

/** For a month report: expenses as they count for one person. */
export function ownParts<E extends { amount: number; payers: { memberId: string; amount: number }[]; splits: { memberId: string; amount: number }[] }>(list: E[], v: Viewer): E[] {
  if (!v) return list;
  return list
    .map((e) => {
      const splits = e.splits.filter((s) => s.memberId === v.memberId);
      return { ...e, amount: splits.reduce((a, s) => a + s.amount, 0), payers: e.payers.filter((p) => p.memberId === v.memberId), splits };
    })
    .filter((e) => e.payers.length || e.splits.length);
}

/** The ids of everyone a repeating bill involves. */
export const billPeople = (b: { payers: unknown; splits: unknown; staffShares?: unknown }) => [
  ...new Set([...(b.payers as { memberId: string }[]), ...(b.splits as { memberId: string }[]), ...((b.staffShares ?? []) as { memberId: string }[])].map((x) => x.memberId)),
];
export const seesBill = (v: Viewer, b: { payers: unknown; splits: unknown; staffShares?: unknown; createdById: string }) => !v || b.createdById === v.userId || billPeople(b).includes(v.memberId);

/** Everyone who paid or shares in an expense. */
export async function expensePeople(expenseId: string) {
  const [p, s, c] = await Promise.all([
    db.expensePayer.findMany({ where: { expenseId }, select: { memberId: true } }),
    db.expenseSplit.findMany({ where: { expenseId }, select: { memberId: true } }),
    db.staffShare.findMany({ where: { expenseId }, select: { memberId: true } }),
  ]);
  return [...new Set([...p, ...s, ...c].map((x) => x.memberId))];
}

type OfficeStyle = { payers: { memberId: string }[]; splits: { memberId: string }[] };
/** Written down the office way: one payer who is also the only split. (Expenses from before a group became an office may be split between people.) */
export const isOfficeStyle = (kind: string, e: OfficeStyle) => kind === "office" && e.payers.length === 1 && e.splits.length === 1 && e.payers[0]!.memberId === e.splits[0]!.memberId;

/** The people who have to be in the group for a repeating bill to go on. When the office pays, whoever added it may leave. */
export function billNeeds(kind: string, b: { payers: unknown; splits: unknown; staffShares?: unknown; ownMoney: boolean }) {
  const style = { payers: b.payers as OfficeStyle["payers"], splits: b.splits as OfficeStyle["splits"] };
  return isOfficeStyle(kind, style) && !b.ownMoney ? billPeople({ payers: [], splits: [], staffShares: b.staffShares }) : billPeople(b);
}

/** The lines of an office expense's receipt: who paid, and what the office and each person cover. */
export function officeReceiptLines(
  e: { amount: number; ownMoney: boolean; staffPercent: number | null; createdById: string; payers: { memberId: string; member: { name: string } }[]; staffShares: { memberId: string; amount: number; member: { name: string } }[] },
  me: Me,
) {
  const you = (id: string, name: string) => (id === me.id ? `${name} (you)` : name);
  const covered = e.staffShares.reduce((a, s) => a + s.amount, 0);
  const all = canManage(me.role) || me.group.membersSeeAll || e.createdById === me.userId;
  const mine = e.staffShares.filter((s) => s.memberId === me.id);
  const rest = e.staffShares.filter((s) => s.memberId !== me.id);
  const line = (s: (typeof rest)[number]) => ({ name: you(s.memberId, s.member.name), amount: s.amount, isMe: s.memberId === me.id });
  const others = all ? rest.map(line) : rest.length ? [{ name: rest.length === 1 ? "1 other person" : `${rest.length} other people`, amount: rest.reduce((a, s) => a + s.amount, 0), isMe: false }] : [];
  return {
    payers: [{ name: e.ownMoney ? `${you(e.payers[0]!.memberId, e.payers[0]!.member.name)}, own money` : "The office", amount: e.amount }],
    shares: [...(covered < e.amount ? [{ name: "The office", amount: e.amount - covered, isMe: false }] : []), ...mine.map(line), ...others],
    splitLabel: covered ? `Staff cover ${e.staffPercent ?? Math.round((covered / e.amount) * 100)}%, off their pay` : "Paid for by",
  };
}
