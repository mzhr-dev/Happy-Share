import "server-only";
import { loadBudget } from "./budget-data";
import type { KindCard } from "./kind-card-words";
import type { Viewer } from "./privacy";
import { canManage } from "./roles";
import { loadSalaries, loadSalaryPerson } from "./salary-data";

export async function loadKindCard(group: { id: string; name: string; currency: string; kind: string }, me: { id: string; role: string }, viewer: Viewer): Promise<KindCard | null> {
  if (group.kind === "office") {
    if (canManage(me.role)) {
      const s = await loadSalaries(group);
      return { kind: "office", month: s.month, manages: true, left: s.totals.left, salary: s.totals.salary, staff: s.people.filter((p) => p.left > 0).length, ready: s.people.some((p) => p.salary !== null), path: `/groups/${group.id}/salary` };
    }
    const p = await loadSalaryPerson(group, me.id, me, false);
    return p && { kind: "office", month: p.month, manages: false, left: p.sheet.left, salary: p.sheet.salary, path: `/groups/${group.id}/salary/${me.id}` };
  }
  if (group.kind === "home") {
    const b = await loadBudget(group, viewer, canManage(me.role));
    return { kind: "home", month: b.month, spent: b.total.spent, limit: b.total.limit, ownOnly: b.ownOnly, path: `/groups/${group.id}/budget` };
  }
  return null;
}
