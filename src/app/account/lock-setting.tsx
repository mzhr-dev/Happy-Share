"use client";

import { useEffect, useState } from "react";
import { disableLock, enableLock, lockAvailable, lockId } from "@/lib/app-lock";
import { haptic } from "@/lib/haptics";

export function LockSetting() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    setOn(!!lockId());
    lockAvailable().then(setSupported);
  }, []);

  if (supported === null) return <p className="text-sm text-slate-500">Checking this device…</p>;
  if (!supported && !on) return <p className="text-sm text-slate-600">This device doesn&apos;t offer fingerprint or face unlock here.</p>;

  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">Lock with fingerprint</span>
          <span className="block text-[13px] leading-snug text-slate-500">
            Ask for your fingerprint or face when Paynest opens, and after a minute away. Only on this device.
          </span>
        </span>
        <input
          type="checkbox"
          className="peer sr-only"
          checked={on}
          disabled={busy}
          onChange={async (e) => {
            setMsg("");
            if (e.target.checked) {
              setBusy(true);
              const res = await enableLock();
              setBusy(false);
              if (res.error) setMsg(res.error);
              else {
                setOn(true);
                haptic(12);
                setMsg("Lock is on ✓");
              }
            } else {
              disableLock();
              setOn(false);
              setMsg("Lock is off");
            }
          }}
        />
        <span
          aria-hidden="true"
          className="relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-credit-700 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-credit-700"
        />
      </label>
      {msg && <p role="status" className="mt-2 text-sm font-medium text-credit-800">{msg}</p>}
    </div>
  );
}
