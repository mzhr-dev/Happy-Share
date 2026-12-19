"use client";

import { useState, useTransition } from "react";
import { approveRequest, cancelRequest, rejectRequest } from "@/app/actions/approvals";
import { ConfirmButton } from "@/components/confirm-button";
import { haptic } from "@/lib/haptics";

export function RequestButtons({ groupId, requestId, canDecide, isMine }: { groupId: string; requestId: string; canDecide: boolean; isMine: boolean }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      {error && <p role="alert" className="mb-2 rounded-xl bg-debit-50 px-3 py-2 text-sm text-debit-800">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {isMine && !canDecide && (
          <ConfirmButton action={cancelRequest.bind(null, groupId, requestId)} message="Take back this request?" confirmLabel="Take back" className="btn-secondary px-4 py-2 text-sm">
            Take back
          </ConfirmButton>
        )}
        {canDecide && (
          <>
            <ConfirmButton
              action={rejectRequest.bind(null, groupId, requestId)}
              message="Reject this change? Nothing in the group will change."
              confirmLabel="Reject"
              className="btn-danger px-4 py-2 text-sm"
            >
              Reject
            </ConfirmButton>
            <button
              type="button"
              disabled={pending}
              className="btn-primary px-5 py-2 text-sm"
              onClick={() =>
                start(async () => {
                  setError("");
                  const res = await approveRequest(groupId, requestId);
                  if (res?.error) setError(res.error);
                  else haptic(12);
                })
              }
            >
              {pending ? "Approving…" : "Approve"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
