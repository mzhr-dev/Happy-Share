"use client";

import { useUser } from "@clerk/nextjs";

/** Your sign-in photo (for example from Google), or your initials when there isn't one. */
export function ProfilePhoto({ name, size = 36 }: { name: string; size?: number }) {
  const { user } = useUser();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (user?.hasImage && user.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.imageUrl} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span style={style} className="inline-flex shrink-0 items-center justify-center rounded-full bg-credit-100 font-semibold text-credit-800">
      {initials || "?"}
    </span>
  );
}
