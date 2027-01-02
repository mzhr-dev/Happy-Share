// Dates for repeating bills. Every date is stored at 12:00 UTC of its day,
// like expense dates, so it shows as the same day everywhere.

export type Frequency = "daily" | "weekly" | "monthly";
export const FREQUENCIES: Frequency[] = ["daily", "weekly", "monthly"];

const DAY = 24 * 60 * 60 * 1000;

export function atNoonUTC(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m, d, 12));
}

/** The date after `date`. Monthly bills keep their day; the 31st falls on the last day in shorter months. */
export function nextOccurrence(date: Date, frequency: Frequency, dayOfMonth: number | null): Date {
  if (frequency === "daily") return new Date(date.getTime() + DAY);
  if (frequency === "weekly") return new Date(date.getTime() + 7 * DAY);
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return atNoonUTC(y, m, Math.min(dayOfMonth ?? date.getUTCDate(), lastDay));
}

/** A bill is due from the start of its day (UTC). */
export function isDue(date: Date, now = new Date()) {
  return date.getTime() - 12 * 60 * 60 * 1000 <= now.getTime();
}

/** First date on or after today, for resuming a paused bill without adding the missed ones. */
export function firstDueFrom(date: Date, frequency: Frequency, dayOfMonth: number | null, now = new Date()) {
  let d = date;
  for (let i = 0; i < 1000 && d.getTime() + 12 * 60 * 60 * 1000 < now.getTime(); i++) d = nextOccurrence(d, frequency, dayOfMonth);
  return d;
}

/** "every week" */
export const everyWords = (f: string) => (f === "daily" ? "every day" : f === "weekly" ? "every week" : "every month");

export function describeSchedule(frequency: string, dayOfMonth: number | null, nextDate: Date) {
  if (frequency === "daily") return "Every day";
  if (frequency === "weekly") {
    return `Every week on ${nextDate.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}`;
  }
  const d = dayOfMonth ?? nextDate.getUTCDate();
  return d >= 29 ? `Every month on the ${ordinal(d)} (or the last day)` : `Every month on the ${ordinal(d)}`;
}

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}
