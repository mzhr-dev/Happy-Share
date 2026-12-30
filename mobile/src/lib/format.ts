import { dateFormat } from "@shared/dates";

const localDay = dateFormat("en-GB", { day: "numeric", month: "short" });

/** Dates as the website shows them (stored dates are UTC noon). */
export const shortDate: (iso: string) => string = dateFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const longDay: (iso: string) => string = dateFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const monthOf: (iso: string) => string = dateFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const isoDay = (iso: string) => iso.slice(0, 10);

/** "5 min ago", "3 h ago", "12 Dec". */
export function when(iso: string, now = new Date()) {
  const d = new Date(iso);
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return localDay(d);
}

export const dateTime: (iso: string) => string = dateFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
