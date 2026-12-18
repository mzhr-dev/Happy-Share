// Money helpers. Amounts are stored as whole "minor units" (paisa / cents).

export const CURRENCIES: Record<string, { symbol: string; label: string }> = {
  PKR: { symbol: "Rs", label: "Pakistani Rupee (Rs)" },
  INR: { symbol: "₹", label: "Indian Rupee (₹)" },
  USD: { symbol: "$", label: "US Dollar ($)" },
  EUR: { symbol: "€", label: "Euro (€)" },
  GBP: { symbol: "£", label: "British Pound (£)" },
  AED: { symbol: "AED", label: "UAE Dirham (AED)" },
  SAR: { symbol: "SAR", label: "Saudi Riyal (SAR)" },
  BDT: { symbol: "৳", label: "Bangladeshi Taka (৳)" },
};

/** "1,200.5" -> 120050. Returns null for anything that isn't a valid non-negative amount. */
export function toMinor(input: string | number): number | null {
  const s = String(input).replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const n = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(n) ? n : null;
}

/** 120050 -> "1200.50" (plain, for form inputs) */
export function toMajorString(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(2, "0")}`;
}

/** 120050, "PKR" -> "Rs 1,200.50"; 120000 -> "Rs 1,200" */
export function formatMoney(minor: number, currency = "PKR", opts: { signed?: boolean } = {}): string {
  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  const abs = Math.abs(minor);
  const hasFraction = abs % 100 !== 0;
  const num = (abs / 100).toLocaleString("en-US", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  const sign = minor < 0 ? "−" : opts.signed && minor > 0 ? "+" : "";
  return `${sign}${symbol} ${num}`;
}
