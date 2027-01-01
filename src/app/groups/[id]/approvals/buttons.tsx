"use client";

import { useEffect, useState } from "react";
import { DecisionChip, RequestButtons } from "@/components/request-buttons";
import { useDecision } from "@/lib/use-decision";

/** One waiting request. A tap answers it at once: the card says so, then folds away. */
export function RequestCard({ groupId, requestId, canDecide, isMine, children }: { groupId: string; requestId: string; canDecide: boolean; isMine: boolean; children: React.ReactNode }) {
  const { decided, error, decide } = useDecision(groupId, requestId);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!decided) return setAway(false); // refused: back on the list
    const t = setTimeout(() => setAway(true), 800);
    return () => clearTimeout(t);
  }, [decided]);
  return (
    <li className={`grid transition-all duration-300 ease-out ${away ? "!mt-0 grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`} inert={away}>
      <div className="min-h-0 overflow-hidden">
        <div className="card p-4">
          {children}
          {decided ? (
            <div role="status" className="mt-3 border-t border-slate-100 pt-3 text-right">
              <DecisionChip status={decided} />
            </div>
          ) : (
            <RequestButtons canDecide={canDecide} isMine={isMine} error={error} decide={decide} />
          )}
        </div>
      </div>
    </li>
  );
}
