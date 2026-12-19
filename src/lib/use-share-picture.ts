"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Turns an off-screen card into a PNG and shares it: the phone's share sheet
 * where there is one, a download on computers, or the plain text as a last resort.
 */
export function useSharePicture({ fileName, text, background = "#f5f7f4" }: { fileName: string; text: string; background?: string }) {
  const [status, setStatus] = useState<"" | "busy" | "saved" | "copied">("");
  const cardRef = useRef<HTMLDivElement>(null);
  const picture = useRef<Promise<File | null> | null>(null);

  function makePicture() {
    picture.current ??= (async () => {
      try {
        await document.fonts.ready;
        const { toBlob } = await import("html-to-image");
        const node = cardRef.current!;
        const blob = await toBlob(node, { pixelRatio: 3, backgroundColor: background, width: node.offsetWidth, height: node.offsetHeight });
        return blob ? new File([blob], fileName, { type: "image/png" }) : null;
      } catch {
        picture.current = null;
        return null;
      }
    })();
    return picture.current;
  }
  // Made ahead of time, so tapping Share opens the share sheet straight away.
  useEffect(() => {
    const t = setTimeout(makePicture, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(s: typeof status) {
    setStatus(s);
    setTimeout(() => setStatus(""), 2000);
  }

  async function share() {
    setStatus("busy");
    const file = await makePicture();
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName.replace(/\.png$/, "") });
      } catch {
        /* closed the share sheet */
      }
      setStatus("");
      return;
    }
    if (file) {
      const url = URL.createObjectURL(file);
      const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return flash("saved");
    }
    await navigator.clipboard.writeText(text);
    flash("copied");
  }

  return { cardRef, share, status };
}
