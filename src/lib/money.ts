// Money helpers. Amounts are stored as whole "minor units" (cents).

export const CURRENCIES: Record<string, { symbol: string; label: string }> = {
  USD: { symbol: "$", label: "US Dollar ($)" },
  EUR: { symbol: "€", label: "Euro (€)" },
  GBP: { symbol: "£", label: "British Pound (£)" },
  CAD: { symbol: "CA$", label: "Canadian Dollar (CA$)" },
  AUD: { symbol: "A$", label: "Australian Dollar (A$)" },
  NZD: { symbol: "NZ$", label: "New Zealand Dollar (NZ$)" },
  CHF: { symbol: "CHF", label: "Swiss Franc (CHF)" },
  SGD: { symbol: "S$", label: "Singapore Dollar (S$)" },
  INR: { symbol: "₹", label: "Indian Rupee (₹)" },
  PKR: { symbol: "Rs", label: "Pakistani Rupee (Rs)" },
  BDT: { symbol: "৳", label: "Bangladeshi Taka (৳)" },
  AED: { symbol: "AED", label: "UAE Dirham (AED)" },
  SAR: { symbol: "SAR", label: "Saudi Riyal (SAR)" },
  TRY: { symbol: "₺", label: "Turkish Lira (₺)" },
  ZAR: { symbol: "R", label: "South African Rand (R)" },
  NGN: { symbol: "₦", label: "Nigerian Naira (₦)" },
  KES: { symbol: "KSh", label: "Kenyan Shilling (KSh)" },
  BRL: { symbol: "R$", label: "Brazilian Real (R$)" },
  MXN: { symbol: "MX$", label: "Mexican Peso (MX$)" },
  PHP: { symbol: "₱", label: "Philippine Peso (₱)" },
  MYR: { symbol: "RM", label: "Malaysian Ringgit (RM)" },
};

const EURO_REGIONS = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");
const REGION_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD", CH: "CHF", SG: "SGD", IN: "INR", PK: "PKR",
  BD: "BDT", AE: "AED", SA: "SAR", TR: "TRY", ZA: "ZAR", NG: "NGN", KE: "KES", BR: "BRL", MX: "MXN",
  PH: "PHP", MY: "MYR", ...Object.fromEntries(EURO_REGIONS.map((r) => [r, "EUR"])),
};

/** Best currency for a browser language like "en-GB" or "fr-FR"; US Dollar when unknown. */
export function currencyForLocale(locale?: string | null): string {
  const region = locale?.split(/[-_]/)[1]?.toUpperCase();
  return (region && REGION_CURRENCY[region]) || "USD";
}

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

/** 120050, "USD" -> "$1,200.50"; 120000 -> "$1,200" */
export function formatMoney(minor: number, currency = "USD", opts: { signed?: boolean } = {}): string {
  const symbol = CURRENCIES[currency]?.symbol ?? currency;
  const abs = Math.abs(minor);
  const hasFraction = abs % 100 !== 0;
  // Commas by hand: the same as toLocaleString("en-US"), which is slow on phones.
  const num = Number.isInteger(abs) && abs < 1e12
    ? String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, ",") + (hasFraction ? `.${String(abs % 100).padStart(2, "0")}` : "")
    : (abs / 100).toLocaleString("en-US", { minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2 });
  const sign = minor < 0 ? "−" : opts.signed && minor > 0 ? "+" : "";
  // "Rs 1,200" and "CHF 1,200" keep a space; "$1,200" and "€1,200" don't.
  const gap = /[A-Za-z]$/.test(symbol) ? " " : "";
  return `${sign}${symbol}${gap}${num}`;
}
