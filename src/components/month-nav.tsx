import Link from "next/link";
import { monthLabel, shiftMonth } from "@/lib/report";

/** ‹ January 2027 › */
export function MonthNav({ path, month, thisMonth }: { path: string; month: string; thisMonth: string }) {
  return (
    <nav className="mb-4 flex items-center justify-between">
      <Link href={`${path}?month=${shiftMonth(month, -1)}`} replace className="btn-secondary h-10 w-10 p-0" aria-label="Previous month">‹</Link>
      <h2 className="text-lg font-bold">{monthLabel(month)}</h2>
      {month < thisMonth ? (
        <Link href={`${path}?month=${shiftMonth(month, 1)}`} replace className="btn-secondary h-10 w-10 p-0" aria-label="Next month">›</Link>
      ) : (
        <span className="w-10" />
      )}
    </nav>
  );
}
