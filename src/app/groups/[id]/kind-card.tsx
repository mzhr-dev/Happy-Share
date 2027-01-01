import Link from "next/link";
import { budgetTone } from "@/lib/budget";
import { kindCardWords, type KindCard as Card } from "@/lib/kind-card-words";
import { monthLabel } from "@/lib/report";

const BAR = { ok: "bg-credit-600", near: "bg-amber-500", over: "bg-debit-600", none: "bg-credit-600" };

/** Office: this month's salaries. Home: this month's budget. Opens the full page. */
export function KindCard({ card, cur }: { card: Card; cur: string }) {
  const { icon, title, big, line } = kindCardWords(card, cur);
  const limit = card.kind === "home" ? card.limit : null;
  return (
    <Link href={card.path} className="card block p-5 transition hover:border-credit-700 active:scale-[0.99]">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-credit-50 text-[22px]" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-slate-500">{title}, {monthLabel(card.month)}</div>
          <div className="truncate text-[15px]">{big && <b className="num text-lg">{big} </b>}<span className="text-slate-600">{line}</span></div>
        </div>
        <span className="text-slate-400" aria-hidden="true">›</span>
      </div>
      {card.kind === "home" && limit !== null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className={`h-2 rounded-full ${BAR[budgetTone(card.spent, limit)]}`} style={{ width: `${Math.min(100, Math.max(2, (card.spent / limit) * 100))}%` }} />
        </div>
      )}
    </Link>
  );
}
