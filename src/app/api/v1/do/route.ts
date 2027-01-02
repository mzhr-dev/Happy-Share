import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { NextResponse } from "next/server";
import { deleteAccount } from "@/app/actions/account";
import { deleteMessage, markChatRead, sendMessage, type SendInput } from "@/app/actions/chat";
import { approveRequest, cancelRequest, rejectRequest } from "@/app/actions/approvals";
import { deleteExpense, saveExpense } from "@/app/actions/expenses";
import {
  addMember,
  addSampleGroups,
  createGroup,
  deleteGroup,
  joinGroup,
  removeMember,
  renameMember,
  resetInviteLink,
  setRole,
  updateGroup,
} from "@/app/actions/groups";
import { addLoanEntry, addLoanPerson, deleteLoanEntry, deleteLoanPerson, renameLoanPerson } from "@/app/actions/loans";
import { markAllRead } from "@/app/actions/notifications";
import { finishTour, hideStart } from "@/app/actions/onboarding";
import { pauseRecurringBill, resumeRecurringBill, stopRecurringBill } from "@/app/actions/recurring";
import { saveBudget } from "@/app/actions/budget";
import { deleteIncome, makeOffice, saveBill, saveIncome, saveStaff } from "@/app/actions/office";
import { addSalaryEntry, deleteSalaryEntry, setSalary } from "@/app/actions/salary";
import { deleteSettlement, recordSettlement } from "@/app/actions/settlements";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * The phone app's way to change things. It runs the very same actions as the
 * website's forms and buttons, so every rule (who may do what, approvals,
 * notifications, the history log) is identical. Each action checks the
 * signed-in person itself.
 *
 * Body: { action, args?: string[], form?: Record<string,string>, input?: object }
 * Answer: { ok, error?, go? } where go is the website page the action would open next.
 */
type Body = { action: string; args?: unknown[]; form?: Record<string, string>; input?: unknown };
type Run = (b: { args: string[]; fd: FormData; input: unknown }) => Promise<unknown>;

const ACTIONS: Record<string, Run> = {
  // groups
  createGroup: ({ fd }) => createGroup(undefined, fd),
  updateGroup: ({ args: [g], fd }) => updateGroup(g, undefined, fd),
  addMember: ({ args: [g], fd }) => addMember(g, undefined, fd),
  renameMember: ({ args: [g, m], fd }) => renameMember(g, m, undefined, fd),
  removeMember: ({ args: [g, m] }) => removeMember(g, m),
  setRole: ({ args: [g, m, role] }) => setRole(g, m, role),
  resetInviteLink: ({ args: [g] }) => resetInviteLink(g),
  joinGroup: ({ args: [code], fd }) => joinGroup(code, undefined, fd),
  addSampleGroups: ({ fd }) => addSampleGroups(undefined, fd),
  deleteGroup: ({ args: [g], fd }) => deleteGroup(g, undefined, fd),
  // expenses and payments
  saveExpense: ({ args: [g, e], input }) => saveExpense(g, e || null, input as Parameters<typeof saveExpense>[2]),
  deleteExpense: ({ args: [g, e] }) => deleteExpense(g, e),
  recordSettlement: ({ args: [g], fd }) => recordSettlement(g, undefined, fd),
  deleteSettlement: ({ args: [g, s] }) => deleteSettlement(g, s),
  // approvals and repeating bills
  approveRequest: ({ args: [g, r] }) => approveRequest(g, r),
  rejectRequest: ({ args: [g, r] }) => rejectRequest(g, r),
  cancelRequest: ({ args: [g, r] }) => cancelRequest(g, r),
  pauseRecurringBill: ({ args: [g, b] }) => pauseRecurringBill(g, b),
  resumeRecurringBill: ({ args: [g, b] }) => resumeRecurringBill(g, b),
  stopRecurringBill: ({ args: [g, b] }) => stopRecurringBill(g, b),
  // offices and homes
  setSalary: ({ args: [g, m, month], fd }) => setSalary(g, m, month, undefined, fd),
  addSalaryEntry: ({ args: [g, m, month], fd }) => addSalaryEntry(g, m, month, undefined, fd),
  deleteSalaryEntry: ({ args: [g, e] }) => deleteSalaryEntry(g, e),
  saveStaff: ({ args: [g, m], fd }) => saveStaff(g, m ?? "", undefined, fd),
  saveIncome: ({ args: [g, i], fd }) => saveIncome(g, i ?? "", undefined, fd),
  deleteIncome: ({ args: [g, i] }) => deleteIncome(g, i),
  saveBill: ({ args: [g, b], input }) => saveBill(g, b, input as Parameters<typeof saveBill>[2]),
  makeOffice: ({ args: [g] }) => makeOffice(g),
  saveBudget: ({ args: [g], fd }) => saveBudget(g, undefined, fd),
  // chat
  sendMessage: ({ args: [g], input }) => sendMessage(g, input as SendInput),
  deleteMessage: ({ args: [g, m] }) => deleteMessage(g, m),
  markChatRead: ({ args: [g] }) => markChatRead(g),
  // loans
  addLoanPerson: ({ fd }) => addLoanPerson(undefined, fd),
  addLoanEntry: ({ args: [p], fd }) => addLoanEntry(p, undefined, fd),
  deleteLoanEntry: ({ args: [p, e] }) => deleteLoanEntry(p, e),
  renameLoanPerson: ({ args: [p], fd }) => renameLoanPerson(p, undefined, fd),
  deleteLoanPerson: ({ args: [p] }) => deleteLoanPerson(p),
  // account
  markAllRead: () => markAllRead(),
  finishTour: () => finishTour(),
  hideStart: () => hideStart(),
  deleteAccount: ({ fd }) => deleteAccount(undefined, fd),
};

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  const run = body && ACTIONS[body.action];
  if (!run) return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  if (!(await getCurrentUser())) return NextResponse.json({ ok: false, error: "Please sign in again." }, { status: 401 });

  const args = (body.args ?? []).map((a) => String(a ?? ""));
  const fd = new FormData();
  for (const [k, v] of Object.entries(body.form ?? {})) if (typeof v === "string") fd.append(k, v);
  try {
    const res = (await run({ args, fd, input: body.input })) as { error?: string } | undefined;
    if (res?.error) return NextResponse.json({ ok: false, error: res.error });
    return NextResponse.json({ ok: true });
  } catch (e) {
    // Actions finish by opening the next page: tell the app which one.
    if (isRedirectError(e)) {
      const go = getURLFromRedirectError(e);
      if (go.startsWith("/login")) return NextResponse.json({ ok: false, error: "Please sign in again." }, { status: 401 });
      return NextResponse.json({ ok: true, go });
    }
    const digest = (e as { digest?: string })?.digest ?? "";
    if (digest.includes("404")) return NextResponse.json({ ok: false, error: "That isn't there any more. Pull down to refresh." }, { status: 404 });
    console.error("api action failed", body.action, e);
    return NextResponse.json({ ok: false, error: "Something went wrong. Try again." }, { status: 500 });
  }
}
