export const CATEGORIES: Record<string, { label: string; icon: string }> = {
  general: { label: "General", icon: "🧾" },
  food: { label: "Food & groceries", icon: "🛒" },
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

// Common words people type, mapped to a category.
const HINTS: [string, string[]][] = [
  ["rent", ["rent", "lease", "deposit", "room", "airbnb", "hotel", "hostel"]],
  ["utilities", ["electric", "electricity", "power", "light bill", "gas", "water", "heating", "utilities", "council tax"]],
  ["internet", ["wifi", "wi-fi", "internet", "broadband", "phone", "mobile", "netflix", "spotify", "subscription"]],
  ["food", ["grocery", "groceries", "supermarket", "milk", "food", "dinner", "lunch", "breakfast", "brunch", "pizza", "coffee", "tea", "fruit", "bread", "eggs", "chicken", "meat", "takeaway", "takeout", "restaurant", "snacks"]],
  ["transport", ["petrol", "fuel", "gas station", "uber", "lyft", "bolt", "bus", "train", "metro", "taxi", "flight", "flights", "parking", "toll", "car rental"]],
  ["entertainment", ["movie", "movies", "cinema", "outing", "trip", "party", "game", "match", "concert", "tickets", "drinks", "bar", "picnic"]],
  ["study", ["book", "books", "notes", "print", "printing", "fee", "fees", "stationery", "course", "tuition"]],
  ["stock", ["stock", "supplies", "inventory", "packing", "materials"]],
  ["shopping", ["shopping", "clothes", "shoes", "amazon", "gift", "gifts"]],
];

/** Best guess at a category from an expense description, or null. */
export function guessCategory(description: string): string | null {
  const text = ` ${description.toLowerCase().replace(/[^a-z0-9\- ]/g, " ")} `;
  for (const [key, words] of HINTS) if (words.some((w) => text.includes(` ${w} `) || text.includes(` ${w}s `))) return key;
  return null;
}
