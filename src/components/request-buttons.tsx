"use client";

import type { Decision } from "@/lib/use-decision";
import { ConfirmButton } from "./confirm-button";

/** Approve / Reject for admins and managers, Take back for the person who asked. */
export function RequestButtons({ canDecide, isMine, error, decide }: { canDecide: boolean; isMine: boolean; error: string; decide: (d: Decision) => void }) {
  if (!canDecide && !isMine) return null;
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      {error && <p role="alert" className="mb-2 rounded-xl bg-debit-50 px-3 py-2 text-sm text-debit-800">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {canDecide ? (
          <>
            {/* The sheet closes at once: the answer shows on the card, not here. */}
            <ConfirmButton action={async () => void decide("rejected")} message="Reject this change? Nothing in the group will change." confirmLabel="Reject" className="btn-danger px-4 py-2 text-sm">
              Reject
            </ConfirmButton>
            <button type="button" className="btn-primary px-5 py-2 text-sm" onClick={() => decide("approved")}>
              Approve
            </button>
          </>
        ) : (
          <ConfirmButton action={async () => void decide("cancelled")} message="Take back this request?" confirmLabel="Take back" className="btn-secondary px-4 py-2 text-sm">
            Take back
          </ConfirmButton>
        )}
      </div>
    </div>
  );
}

export function DecisionChip({ status, by }: { status: string; by?: string | null }) {
  const [tone, word] =
    status === "approved" ? ["bg-credit-100 text-credit-800", "✓ Approved"] : status === "rejected" ? ["bg-debit-100 text-debit-800", "Rejected"] : ["bg-slate-100 text-slate-600", "Taken back"];
  return (
    <span className={`pop-in inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {word}
      {by && status !== "cancelled" ? ` by ${by}` : ""}
    </span>
  );
}
