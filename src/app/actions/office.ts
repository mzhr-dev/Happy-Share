"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { logActivity, requireMembership } from "@/lib/access";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form-state";
import { createRequest, prepareExpense, type ExpenseInput } from "@/lib/group-ops";
import { formatMoney, toMinor } from "@/lib/money";
import { notifyGroup } from "@/lib/notify";
import { payWords, toPercent } from "@/lib/office";
import { applyIncome, officeBills, prepareIncome, type IncomeInput } from "@/lib/office-data";
import { billPeople } from "@/lib/privacy";
import { monthKey, monthLabel, parseMonth } from "@/lib/report";
import { canActOn, canManage } from "@/lib/roles";
import { rateFor } from "@/lib/salary";
import { everyWords, type Frequency } from "@/lib/schedule";

async function office(groupId: string) {
  const m = await requireMembership(groupId);
  if (m.group.kind !== "office") notFound();
  return m;
}
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "");

/** Adds someone to the office (memberId "") or changes their job and how they're paid. */
export async function saveStaff(groupId: string, memberId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, member: me, group } = await office(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can change staff." };
  const name = z.string().trim().min(1, "Please enter a name.").max(60, "Name is too long.").safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const job = text(fd, "job").trim().slice(0, 60);
  const pay = text(fd, "pay");
  const hasSalary = pay === "salary" || pay === "both";
  const hasCommission = pay === "commission" || pay === "both";
  const salary = hasSalary ? toMinor(text(fd, "salary")) : 0;
  if (salary === null || (hasSalary && salary <= 0)) return { error: "Enter the monthly salary." };
  if (salary > 2_000_000_000) return { error: "That amount is too big." };
  const percent = hasCommission ? toPercent(text(fd, "commission")) : null;
  if (hasCommission && !percent) return { error: "Enter the commission as a percentage, like 5 or 12.5." };
  const from = parseMonth(text(fd, "from")) ?? monthKey(new Date());
  if (from > monthKey(new Date())) return { error: "Pick a month that has started." };

  let target = memberId ? await db.member.findFirst({ where: { id: memberId, groupId, active: true } }) : null;
  if (memberId && !target) return { error: "This person isn't in the group any more." };
  const isNew = !target;
  if (!target) {
    if ((await db.member.count({ where: { groupId, active: true } })) >= 100) return { error: "A group can have at most 100 members." };
    target = await db.member.create({ data: { groupId, name: name.data, job, commissionPercent: percent } });
  } else {
    const renames = name.data !== target.name;
    if (renames && target.id !== me.id && !canActOn(me.role, target.role)) return { error: "You can't rename this person." };
    await db.member.update({ where: { id: target.id }, data: { name: name.data, job, commissionPercent: percent } });
  }
  const rates = await db.salaryRate.findMany({ where: { memberId: target.id } });
  const before = rateFor(rates, from);
  if ((before ?? 0) !== salary) await db.salaryRate.upsert({ where: { memberId_fromMonth: { memberId: target.id, fromMonth: from } }, create: { groupId, memberId: target.id, fromMonth: from, amount: salary }, update: { amount: salary } });

  const words = payWords(salary, percent, group.currency);
  if (isNew) await logActivity(groupId, user, `added ${name.data} to the staff${job ? ` as ${job}` : ""}`, { kind: "people", forAll: true });
  else if (name.data !== target.name || job !== target.job) await logActivity(groupId, user, `changed ${target.name}'s details to ${name.data}${job ? `, ${job}` : ""}`, { kind: "people", forAll: true });
  const payChanged = (before ?? 0) !== salary || (isNew ? percent !== null : percent !== target.commissionPercent);
  if (payChanged) {
    const since = (before ?? 0) !== salary ? ` from ${monthLabel(from)}` : "";
    const set = words === "No pay set" ? "no pay" : words;
    await logActivity(groupId, user, `set ${name.data}'s pay to ${set}${since}`, { kind: "salary", members: [target.id] });
    if (target.userId) await notifyGroup(groupId, user.id, { kind: "salary", only: [target.userId], url: `/groups/${groupId}/salary/${target.id}`, body: () => `${user.name} set your pay to ${set}${since}` });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(isNew ? `/groups/${groupId}/salary` : `/groups/${groupId}/salary/${target.id}`);
}

/**
 * Writes down money that came in (incomeId "" for a new one). Staff can send in what they
 * brought in themselves; an admin or manager approves it. Their commission can't be changed by them.
 */
export async function saveIncome(groupId: string, incomeId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, member: me, group } = await office(groupId);
  const manages = canManage(me.role);
  if (!manages && incomeId) return { error: "Only an admin or manager can change this." };
  const old = incomeId ? await db.income.findFirst({ where: { id: incomeId, groupId } }) : null;
  const input: IncomeInput = { description: text(fd, "description"), amount: text(fd, "amount"), date: text(fd, "date"), memberId: manages ? text(fd, "memberId") : me.id, percent: manages ? text(fd, "percent") : "" };
  const res = await prepareIncome(groupId, input, old?.memberId);
  if ("error" in res) return res;
  const p = res.prep;
  const money = (n: number) => formatMoney(n, group.currency);

  if (!manages) {
    const words = `"${p.description}" (${money(p.amount)})`;
    const r = await createRequest(groupId, me.id, { kind: "income.create", payload: { input: p.input }, summary: `Income ${words}`, amount: p.amount });
    await logActivity(groupId, user, `brought in ${words}`, { kind: "income", members: [me.id], requestId: r.id });
    await notifyGroup(groupId, user.id, { kind: "request", managersOnly: true, url: `/groups/${groupId}/approvals`, body: () => `${user.name} brought in ${words}. Tap to review.` });
    revalidatePath(`/groups/${groupId}`, "layout");
    redirect(`/groups/${groupId}?sent=1`);
  }

  const done = await applyIncome(groupId, group.currency, incomeId || null, p, user.id);
  if ("error" in done) return done;
  await logActivity(groupId, user, done.message, { kind: "income", members: done.members });
  if (p.userId && p.commission)
    await notifyGroup(groupId, user.id, { kind: "income", only: [p.userId], url: `/groups/${groupId}/salary/${p.memberId}`, body: () => `"${p.description}" earned you ${money(p.commission)} commission` });
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}${monthKey(p.date) === monthKey(new Date()) ? "" : `?month=${monthKey(p.date)}`}`);
}

export async function deleteIncome(groupId: string, incomeId: string): Promise<FormState> {
  const { user, member: me, group } = await office(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can delete this." };
  const i = await db.income.findFirst({ where: { id: incomeId, groupId } });
  if (i) {
    await db.income.delete({ where: { id: i.id } });
    await logActivity(groupId, user, `deleted the income "${i.description}" (${formatMoney(i.amount, group.currency)})`, { kind: "income", members: i.memberId ? [i.memberId] : [] });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}

/** Changes a repeating expense from its next date on. What was already added stays as it is. */
export async function saveBill(groupId: string, billId: string, input: ExpenseInput): Promise<{ error: string } | undefined> {
  const { user, member: me, group } = await office(groupId);
  if (!canManage(me.role)) return { error: "Only an admin or manager can change repeating expenses." };
  const bill = await db.recurringBill.findFirst({ where: { id: billId, groupId } });
  if (!bill) return { error: "This repeating expense was stopped." };
  if (!input.office || !input.repeat || input.repeat === "none") return { error: "Pick how often it repeats." };
  const payer = input.office.ownMoney ? input.payers[0]?.memberId ?? me.id : me.id;
  const res = await prepareExpense(groupId, group.currency, { ...input, payers: [{ memberId: payer, amount: input.amount }] }, { kind: group.kind });
  if ("error" in res) return res;
  const p = res.prep;
  const last = await db.expense.findFirst({ where: { recurringBillId: billId }, orderBy: { date: "desc" }, select: { date: true } });
  if (last && p.date <= last.date) return { error: "Pick a next date after the last one that was added." };
  const frequency = input.repeat as Frequency;
  await db.recurringBill.update({
    where: { id: billId },
    data: {
      description: p.description, amount: p.total, category: p.category, splitType: p.splitType, fromFund: false, frequency, active: true,
      dayOfMonth: frequency === "monthly" ? p.date.getUTCDate() : null,
      nextDate: p.date, payers: p.payers, splits: p.splits, ownMoney: p.ownMoney, staffPercent: p.staffPercent, staffShares: p.staff,
    },
  });
  await logActivity(groupId, user, `changed the repeating expense "${p.description}" to ${formatMoney(p.total, group.currency)} ${everyWords(frequency)}`, { kind: "bill", members: [...billPeople(bill), ...p.staff.map((s) => s.memberId)] });
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}/recurring`);
}

/** Turns any other group into an office. There's no way back, so only an admin can. */
export async function makeOffice(groupId: string): Promise<FormState> {
  const { user, member: me, group } = await requireMembership(groupId);
  if (me.role !== "admin") return { error: "Only an admin can turn this group into an office." };
  if (group.kind !== "office") {
    await db.$transaction([...(await officeBills(groupId)), db.group.update({ where: { id: groupId }, data: { kind: "office", requireApproval: true, membersCanAddPeople: false } })]);
    await logActivity(groupId, user, "turned this group into an office", { kind: "group", forAll: true });
  }
  revalidatePath(`/groups/${groupId}`, "layout");
  redirect(`/groups/${groupId}`);
}
