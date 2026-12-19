export const CATEGORIES: Record<string, { label: string; icon: string }> = {
  general: { label: "General", icon: "🧾" },
  food: { label: "Food & groceries", icon: "🍛" },
  rent: { label: "Rent", icon: "🏠" },
  utilities: { label: "Electricity, gas & water", icon: "💡" },
  internet: { label: "Internet & mobile", icon: "📶" },
  transport: { label: "Transport & fuel", icon: "🚗" },
  shopping: { label: "Shopping", icon: "🛍️" },
  entertainment: { label: "Outings & fun", icon: "🎉" },
  study: { label: "Books & study", icon: "📚" },
  stock: { label: "Stock & supplies", icon: "📦" },
  other: { label: "Other", icon: "✳️" },
};
export const categoryOf = (key: string) => CATEGORIES[key] ?? CATEGORIES.general;

// Words people type, in English and Roman Urdu, mapped to a category.
const HINTS: [string, string[]][] = [
  ["rent", ["rent", "kiraya", "kiraaya", "hostel fee", "room"]],
  ["utilities", ["bijli", "electric", "electricity", "light bill", "gas", "sui gas", "water", "pani", "paani", "wapda", "k-electric", "lesco", "iesco"]],
  ["internet", ["wifi", "wi-fi", "internet", "net bill", "ptcl", "mobile", "load", "package", "jazz", "zong", "telenor", "ufone"]],
  ["food", ["grocery", "groceries", "sabzi", "doodh", "milk", "atta", "khana", "food", "dinner", "lunch", "breakfast", "nashta", "biryani", "pizza", "chai", "tea", "fruit", "bread", "anday", "eggs", "chicken", "meat", "gosht", "foodpanda", "mart"]],
  ["transport", ["petrol", "fuel", "uber", "careem", "indrive", "rickshaw", "bus", "train", "taxi", "bykea", "parking", "toll"]],
  ["entertainment", ["movie", "cinema", "outing", "trip", "party", "game", "match", "picnic"]],
  ["study", ["book", "books", "notes", "photocopy", "print", "fee", "fees", "stationery", "course"]],
  ["stock", ["stock", "supplies", "maal", "inventory", "packing"]],
  ["shopping", ["shopping", "clothes", "kapray", "shoes", "daraz"]],
];

/** Best guess at a category from an expense description, or null. */
export function guessCategory(description: string): string | null {
  const text = ` ${description.toLowerCase().replace(/[^a-z0-9\- ]/g, " ")} `;
  for (const [key, words] of HINTS) if (words.some((w) => text.includes(` ${w} `) || text.includes(` ${w}s `))) return key;
  return null;
}
