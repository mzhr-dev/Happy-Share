import { currencyForLocale } from "@shared/money";

/** The phone's language, e.g. "en-PK", for picking a sensible currency. */
export function phoneLocale() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return "en-US";
  }
}
export const phoneCurrency = () => currencyForLocale(phoneLocale());
