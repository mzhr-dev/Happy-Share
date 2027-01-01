import { formatMoney } from "./money";

/** The card at the top of an office or home group: this month's salaries, or its budget. */
export type KindCard =
  | { kind: "office"; month: string; manages: true; left: number; salary: number; staff: number; ready: boolean; path: string }
  | { kind: "office"; month: string; manages: false; left: number; salary: number | null; path: string }
  | { kind: "home"; month: string; spent: number; limit: number | null; ownOnly: boolean; path: string };

/** What the card says. Shared by the website and the phone app. */
export function kindCardWords(c: KindCard, currency: string): { icon: string; title: string; big: string; line: string } {
  const m = (n: number) => formatMoney(Math.abs(n), currency);
  if (c.kind === "office") {
    const line = c.manages
      ? !c.ready ? "Set what each person earns" : c.staff ? `left to pay ${c.staff} ${c.staff === 1 ? "person" : "people"}` : "left. Everyone is paid"
      : c.salary === null && !c.left ? "No salary set yet" : c.left < 0 ? "taken more than earned so far" : "still to get";
    const unset = c.manages ? !c.ready : c.salary === null && !c.left;
    return { icon: "💼", title: c.manages ? "Salaries" : "My salary", big: unset ? "" : m(c.left), line };
  }
  const left = c.limit === null ? null : c.limit - c.spent;
  return {
    icon: "🏠",
    title: c.ownOnly ? "My spending" : "Home budget",
    big: m(left ?? c.spent),
    line: left === null ? (c.ownOnly ? "your part this month" : "spent. Tap to set a budget") : left < 0 ? `over the ${m(c.limit!)} budget` : `left of ${m(c.limit!)}`,
  };
}
