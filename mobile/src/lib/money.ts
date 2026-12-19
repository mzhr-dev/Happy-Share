// Same rules as the website: amounts are whole minor units (cents).
const SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", CAD: "CA$", AUD: "A$", NZD: "NZ$", CHF: "CHF", SGD: "S$", INR: "₹", PKR: "Rs",
  BDT: "৳", AED: "AED", SAR: "SAR", TRY: "₺", ZAR: "R", NGN: "₦", KES: "KSh", BRL: "R$", MXN: "MX$", PHP: "₱", MYR: "RM",
};

function group(n: number) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 120050, "USD" -> "$1,200.50"; 120000 -> "$1,200" */
export function formatMoney(minor: number, currency = "USD", opts: { signed?: boolean } = {}) {
  const symbol = SYMBOLS[currency] ?? currency;
  const abs = Math.abs(minor);
  const frac = abs % 100;
  const num = group(Math.floor(abs / 100)) + (frac ? "." + String(frac).padStart(2, "0") : "");
  const sign = minor < 0 ? "−" : opts.signed && minor > 0 ? "+" : "";
  const gap = /[A-Za-z]$/.test(symbol) ? " " : "";
  return `${sign}${symbol}${gap}${num}`;
}

export const CATEGORY_ICONS: Record<string, string> = {
  general: "🧾", food: "🛒", rent: "🏠", utilities: "💡", internet: "📶", transport: "🚗",
  shopping: "🛍️", entertainment: "🎉", study: "📚", stock: "📦", other: "✳️",
};

export function shortDate(iso: string) {
  const d = new Date(iso);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${d.getDate()} ${months[d.getMonth()]}${sameYear ? "" : ` ${d.getFullYear()}`}`;
}
