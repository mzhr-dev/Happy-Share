/** Words and example numbers for the first-time welcome tour and the "Getting started" checklist (website and app). */

// Rough size of one US dollar in each currency, so example amounts look normal.
export const DOLLAR_SCALE: Record<string, number> = {
  INR: 85, PKR: 280, BDT: 120, AED: 4, SAR: 4, TRY: 40, ZAR: 18, NGN: 1500, KES: 130,
  BRL: 5.5, MXN: 18, PHP: 58, MYR: 4.5,
};

export const TOUR = [
  { key: "group", title: "Make a group", body: "One group for each thing you share: your flat, a trip, the office lunch. Add people by name or send them the invite link." },
  { key: "expense", title: "Add what you spend", body: "Say what it was, how much, and who paid. Paynest splits it equally, or any way you choose." },
  { key: "balance", title: "See who owes whom", body: "Everyone's balance updates at once. Green is money coming back to you, red is money you owe." },
  { key: "settle", title: "Settle up", body: "When someone pays you back, record it. Their balance drops to zero, and everyone in the group sees it." },
] as const;

export const START_STEPS = {
  group: { title: "Make your first group", hint: "For your flat, a trip or your team" },
  people: { title: "Add the people you share with", hint: "Type their names or send the invite link" },
  expense: { title: "Add your first expense", hint: "What it was, how much, who paid" },
  settle: { title: "Record a payment", hint: "When someone pays back, mark it here" },
} as const;

/** The example bill in the tour: groceries for three, in the person's own currency. */
export function tourAmounts(currency: string) {
  const k = DOLLAR_SCALE[currency] ?? 1;
  const share = Math.round((3000 * k) / 100) * 100;
  return { total: share * 3, share };
}
