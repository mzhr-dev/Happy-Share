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
