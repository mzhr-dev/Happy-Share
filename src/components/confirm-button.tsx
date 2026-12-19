"use client";

import { useRef, useState, useTransition } from "react";
import { haptic } from "@/lib/haptics";

/**
 * A button that asks "are you sure?" in an in-app sheet (slides up from the
 * bottom on phones) before running a server action, instead of the browser's
 * own pop-up.
 */
export function ConfirmButton({
  action,
  message,
  children,
  className,
  label,
  confirmLabel,
  tone = "danger",
}: {
  action: () => Promise<unknown>;
  message: string;
  children: React.ReactNode;
  className?: string;
  label?: string;
  confirmLabel?: string;
  tone?: "danger" | "normal";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const close = () => ref.current?.close();
  const yes = confirmLabel ?? (typeof children === "string" ? children : label ?? "Confirm");

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        onClick={() => {
          setError("");
          ref.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog
        ref={ref}
        className="sheet"
        onClick={(e) => {
          if (e.target === ref.current && !pending) close(); // tap outside closes
        }}
      >
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
          <p className="text-[17px] font-medium leading-snug text-ink">{message}</p>
          {error && <p role="alert" className="mt-3 rounded-xl bg-debit-50 px-3.5 py-2.5 text-sm text-debit-800">{error}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary py-3" onClick={close} disabled={pending}>
              Cancel
            </button>
            <button
              type="button"
              disabled={pending}
              className={`btn py-3 ${tone === "danger" ? "bg-debit-700 text-white hover:bg-debit-800" : "bg-credit-700 text-on-accent hover:bg-credit-800"}`}
              onClick={() =>
                start(async () => {
                  haptic(12);
                  const result = await action();
                  if (result && typeof result === "object" && "error" in result && result.error) setError(String(result.error));
                  else close();
                })
              }
            >
              {pending ? "Working…" : yes}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
