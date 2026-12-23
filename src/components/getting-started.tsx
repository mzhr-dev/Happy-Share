import Link from "next/link";
import { hideStart } from "@/app/actions/onboarding";
import type { StartStep } from "@/lib/onboarding";
import { START_STEPS } from "@/lib/tour";

/**
 * "Getting started" on the home page for new people: four real steps that tick themselves
 * off as they are done, each opening the page where it happens.
 */
export function GettingStarted({ steps, groupId }: { steps: StartStep[]; groupId: string | null }) {
  const done = steps.filter((s) => s.done).length;
  const nextKey = steps.find((s) => !s.done)?.key;
  const href = (k: StartStep["key"]) =>
    k === "group" || !groupId ? "/groups/new" : k === "people" ? `/groups/${groupId}/settings` : k === "expense" ? `/groups/${groupId}/expenses/new` : `/groups/${groupId}/settle`;
  return (
    <section className="card mt-8 overflow-hidden" aria-label="Getting started">
      <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <h2 className="text-[17px] font-semibold">Getting started</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {done} of {steps.length} done
          </p>
        </div>
        <form action={hideStart}>
          <button type="submit" className="rounded-full px-2 py-1 text-sm font-semibold text-slate-500 hover:text-ink">
            Hide
          </button>
        </form>
      </div>
      <div className="mx-5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <div className="h-full rounded-full bg-credit-600 transition-[width] duration-500" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-3 pb-2">
        {steps.map((s, i) => {
          const words = START_STEPS[s.key];
          const isNext = s.key === nextKey;
          const body = (
            <>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                  s.done ? "bg-credit-700 text-on-accent" : isNext ? "border-2 border-credit-600 text-credit-800" : "border border-slate-300 text-slate-400"
                }`}
              >
                {s.done ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-semibold ${s.done ? "text-slate-400 line-through decoration-slate-300" : ""}`}>{words.title}</span>
                {!s.done && <span className="block text-[13px] text-slate-500">{words.hint}</span>}
              </span>
              {!s.done && (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={isNext ? "text-credit-700" : "text-slate-300"} aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              )}
            </>
          );
          return (
            <li key={s.key}>
              {s.done ? (
                <div className="flex items-center gap-3 px-5 py-2.5">{body}</div>
              ) : (
                <Link href={href(s.key)} className={`flex items-center gap-3 px-5 py-2.5 transition hover:bg-slate-100 ${isNext ? "bg-credit-50/60" : ""}`}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
