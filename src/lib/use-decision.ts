"use client";

import { useState } from "react";
import { approveRequest, cancelRequest, rejectRequest } from "@/app/actions/approvals";
import { haptic } from "./haptics";

export type Decision = "approved" | "rejected" | "cancelled";
export const DECIDED: Record<string, string> = { approved: "Approved", rejected: "Rejected", cancelled: "Taken back" };

/**
 * Approve, reject or take back a request. The answer shows at once, before the
 * server has replied; if the server refuses, the buttons come back with the reason.
 */
export function useDecision(groupId: string, requestId: string, onDone?: () => void) {
  const [decided, setDecided] = useState<Decision | null>(null);
  const [error, setError] = useState("");
  const decide = async (d: Decision) => {
    if (decided) return;
    haptic(12);
    setError("");
    setDecided(d);
    const run = d === "approved" ? approveRequest : d === "rejected" ? rejectRequest : cancelRequest;
    const res = await run(groupId, requestId).catch(() => ({ error: "That didn't go through. Check your internet and try again." }));
    if (res && "error" in res && res.error) {
      setDecided(null);
      setError(res.error);
    } else onDone?.();
  };
  return { decided, error, decide };
}
