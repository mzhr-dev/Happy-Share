/** The chat's own shape while it loads: header, bubbles from the bottom up, and the message box. */
const TALK: { mine?: boolean; name?: boolean; last?: boolean; lines: string[] }[] = [
  { name: true, lines: ["w-36"] },
  { last: true, lines: ["w-52", "w-28"] },
  { mine: true, last: true, lines: ["w-44"] },
  { name: true, last: true, lines: ["w-56", "w-40"] },
  { mine: true, lines: ["w-48", "w-32"] },
  { mine: true, last: true, lines: ["w-28"] },
  { name: true, last: true, lines: ["w-44"] },
];

export default function Loading() {
  const bar = "animate-pulse rounded-md bg-slate-200";
  return (
    <div className="flex h-dvh flex-col bg-chat-bg" aria-busy="true" aria-label="Loading">
      <div className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <div className="h-10 w-10 animate-pulse rounded-full bg-slate-200" />
          <div className="flex-1 space-y-1.5">
            <div className={`${bar} h-4 w-36`} />
            <div className={`${bar} h-3 w-24`} />
          </div>
        </div>
      </div>
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col justify-end overflow-hidden px-3 pb-4 sm:px-6">
        {TALK.map((m, i) => {
          const first = i === 0 || TALK[i - 1]!.last;
          return (
            <div key={i} className={`flex items-end gap-2 ${m.mine ? "justify-end" : ""} ${first ? "mt-3" : "mt-0.5"}`}>
              {!m.mine && <div className={`h-7 w-7 shrink-0 rounded-full ${m.last ? "animate-pulse bg-slate-200" : ""}`} />}
              <div>
                {m.name && <div className={`${bar} mb-1.5 ml-3 h-2.5 w-20`} />}
                <div className={`space-y-2 rounded-[20px] px-3.5 py-3 ${m.mine ? "bg-mine/75" : "bg-bubble"}`}>
                  {m.lines.map((w, j) => (
                    <div key={j} className={`h-2.5 animate-pulse rounded-md ${w} ${m.mine ? "bg-white/30" : "bg-slate-300/70"}`} />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="border-t border-rule bg-chat-bg pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-3 py-2.5 sm:px-6">
          <div className="h-10 w-10 shrink-0" />
          <div className="flex h-11 flex-1 items-center rounded-3xl bg-bubble px-4 text-[16px] text-slate-400">Message · type @ to tag</div>
          <div className="h-10 w-10 shrink-0 rounded-full bg-bubble" />
        </div>
      </div>
    </div>
  );
}
