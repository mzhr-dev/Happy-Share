import "server-only";
import { categoryOf } from "./categories";
import { db } from "./db";
import type { ExpenseInput, PaymentInput } from "./group-ops";
import { formatMoney, toMinor } from "./money";
import { monthLabel } from "./report";
import type { IncomeInput } from "./office-data";
import type { SalaryInput } from "./salary-data";

const dayFmt = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? dayFmt.format(new Date(`${iso}T12:00:00Z`)) : iso);

type Request = { kind: string; targetId: string | null; payload: unknown };

/** A few lines that explain what each waiting request would change. */
export async function requestDetails(groupId: string, currency: string, meId: string, requests: Request[]) {
  if (!requests.length) return () => [];
  const [members, targets] = await Promise.all([
    db.member.findMany({ where: { groupId }, select: { id: true, name: true } }),
    db.expense.findMany({
      where: { groupId, id: { in: requests.filter((r) => r.kind.startsWith("expense.") && r.targetId).map((r) => r.targetId!) } },
      select: { id: true, amount: true, description: true },
    }),
  ]);
  const name = (mid: string) => (mid === meId ? "you" : members.find((m) => m.id === mid)?.name ?? "someone");
  const m = (v: number) => formatMoney(v, currency);
  return (r: Request): string[] => {
    const p = r.payload as { input?: unknown };
    if ((r.kind === "expense.create" || r.kind === "expense.update") && p.input) {
      const e = p.input as ExpenseInput;
      const cat = categoryOf(e.category);
      const old = targets.find((t) => t.id === r.targetId);
      const payers = e.payers.length === 1 ? name(e.payers[0].memberId) : e.payers.map((x) => `${name(x.memberId)} ${m(toMinor(x.amount || "0") ?? 0)}`).join(", ");
      const alone = e.payers.length === 1 && e.splits.length === 1 && e.splits[0].memberId === e.payers[0].memberId;
      if (e.office)
        return [
          `${cat.icon} ${cat.label}, ${day(e.date)}`,
          e.office.ownMoney ? `${payers === "you" ? "Your" : `${payers}'s`} own money, given back with their pay` : "Paid by the office",
          e.office.percent ? `Staff cover ${e.office.percent}%: ${e.office.members.map(name).join(", ")}` : null,
          old ? `Now: "${old.description}" for ${m(old.amount)}` : r.kind === "expense.update" ? "The expense has been deleted since" : null,
        ].filter(Boolean) as string[];
      return [
        `${cat.icon} ${cat.label}, ${day(e.date)}`,
        `Paid by ${payers}`,
        alone ? null : `Split ${e.splitType === "equal" ? "equally" : `by ${e.splitType}`} between ${e.splits.map((s) => name(s.memberId)).join(", ")}`,
        old ? `Now: "${old.description}" for ${m(old.amount)}` : r.kind === "expense.update" ? "The expense has been deleted since" : null,
      ].filter(Boolean) as string[];
    }
    if (r.kind === "payment.create" && p.input) {
      const pay = p.input as PaymentInput;
      return [`On ${day(pay.date)}${pay.note ? `: ${pay.note}` : ""}`];
    }
    if (r.kind === "salary.create" && p.input) {
      const s = p.input as SalaryInput;
      return [`${monthLabel(s.month)} salary, on ${day(s.date)}`];
    }
    if (r.kind === "income.create" && p.input) return [`On ${day((p.input as IncomeInput).date)}. Their commission is added when it's approved`];
    if (r.kind === "expense.delete" && !targets.some((t) => t.id === r.targetId)) return ["Already deleted"];
    return [];
  };
}
