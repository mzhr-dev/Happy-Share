"use client";

import { useEffect, useState } from "react";

/**
 * On an Android phone, an invite can go on in the Paynest app. Some apps open
 * links in their own little browser, so the phone never offers the app itself.
 * Without the app installed, the button goes to the download page.
 */
export function OpenInApp({ code }: { code: string }) {
  const [href, setHref] = useState<string>();
  useEffect(() => {
    if (!/android/i.test(navigator.userAgent)) return;
    const fallback = encodeURIComponent(`${location.origin}/download`);
    setHref(`intent://join/${encodeURIComponent(code)}#Intent;scheme=paynest;package=app.paynest;S.browser_fallback_url=${fallback};end`);
  }, [code]);
  if (!href) return null;
  return (
    <div className="mb-6 w-full">
      <a href={href} className="btn-primary w-full">Open in the Paynest app</a>
      <p className="mt-3 text-center text-sm text-slate-500">or carry on here</p>
    </div>
  );
}
