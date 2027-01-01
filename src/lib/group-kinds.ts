/** What a group is for. Shared by the website and the phone app. */

export type GroupKind = "split" | "office" | "home";

export const GROUP_KINDS: { key: GroupKind; icon: string; label: string; hint: string; names: string }[] = [
  { key: "split", icon: "🧾", label: "Shared expenses", hint: "Flatmates, trips, friends: see who owes whom.", names: "e.g. Flat 4B, Lisbon Trip" },
  { key: "office", icon: "🏢", label: "Office & salaries", hint: "Salaries, advances and office expenses.", names: "e.g. Main office, Shop staff" },
  { key: "home", icon: "🏠", label: "Home budget", hint: "Set a monthly budget and see what's left.", names: "e.g. Our home, Family" },
];

export const isGroupKind = (k: unknown): k is GroupKind => GROUP_KINDS.some((x) => x.key === k);
export const kindLabel = (k: string) => (GROUP_KINDS.find((x) => x.key === k) ?? GROUP_KINDS[0]!).label;
/** In offices and homes an expense is normally just recorded, not split between people. */
export const recordsOnly = (k: string | undefined) => k === "office" || k === "home";
