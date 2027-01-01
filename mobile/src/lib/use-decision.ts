import { useState } from "react";
import { useAct } from "./api";
import { success, tap } from "./haptics";

export type Decision = "approved" | "rejected" | "cancelled";
const ACTION: Record<Decision, string> = { approved: "approveRequest", rejected: "rejectRequest", cancelled: "cancelRequest" };

/**
 * Approve, reject or take back a request. The answer shows at once, before the server has
 * replied; if the server refuses, the buttons come back with the reason.
 */
export function useDecision(groupId: string, requestId: string, onDone?: () => void) {
  const act = useAct();
  const [decided, setDecided] = useState<Decision | null>(null);
  const [error, setError] = useState("");
  const decide = async (d: Decision) => {
    if (decided) return;
    if (d === "approved") success();
    else tap(true);
    setError("");
    setDecided(d);
    const r = await act(ACTION[d], { args: [groupId, requestId] });
    if (!r.ok) {
      setDecided(null);
      setError(r.error ?? "That didn't go through. Try again.");
    } else onDone?.();
  };
  return { decided, error, decide };
}
