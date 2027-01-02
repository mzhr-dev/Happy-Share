import { router } from "expo-router";
import { View } from "react-native";
import { budgetTone } from "@shared/budget";
import { GROUP_KINDS, type GroupKind } from "@shared/group-kinds";
import { kindCardWords, type KindCard as CardData } from "@shared/kind-card-words";
import { monthLabel } from "@shared/report";
import { useTheme } from "@/lib/theme";
import { RadioCard } from "./form";
import { Card, Chevron, T } from "./ui";

/** How much of a budget is used: green, amber when close, red when over. */
export function BudgetBar({ spent, limit, track, fill }: { spent: number; limit: number; track?: string; fill?: string }) {
  const t = useTheme();
  const color = fill ?? { ok: t.credit600, near: "#f59e0b", over: t.debit600, none: t.slate300 }[budgetTone(spent, limit)];
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: track ?? t.slate100, overflow: "hidden" }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: color, width: `${Math.min(100, Math.max(spent ? 2 : 0, (spent / limit) * 100))}%` }} />
    </View>
  );
}

/** Office: this month's salaries. Home: this month's budget. Opens the full screen. */
export function KindCard({ card, cur }: { card: CardData; cur: string }) {
  const t = useTheme();
  const { icon, title, big, line } = kindCardWords(card, cur);
  return (
    <Card pad={16} onPress={() => router.push(card.path as never)}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.credit50, alignItems: "center", justifyContent: "center" }}>
          <T size={22} lh={1.2}>
            {icon}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={13} color={t.slate500}>
            {title}, {monthLabel(card.month)}
          </T>
          <T size={15} color={t.slate600} numberOfLines={1}>
            {big ? (
              <T size={18} weight="700" num ls={0}>
                {big}{" "}
              </T>
            ) : null}
            {line}
          </T>
        </View>
        <Chevron />
      </View>
      {card.kind === "home" && card.limit !== null && (
        <View style={{ marginTop: 12 }}>
          <BudgetBar spent={card.spent} limit={card.limit} />
        </View>
      )}
    </Card>
  );
}

/** What the group is for, as three cards. */
export function KindPicker({ value, onChange, kinds = GROUP_KINDS }: { value: string; onChange: (k: GroupKind) => void; kinds?: typeof GROUP_KINDS }) {
  return (
    <View style={{ gap: 8 }}>
      {kinds.map((k) => (
        <RadioCard
          key={k.key}
          on={value === k.key}
          onPress={() => onChange(k.key)}
          title={k.label}
          hint={k.hint}
          left={
            <T size={24} lh={1.2}>
              {k.icon}
            </T>
          }
        />
      ))}
    </View>
  );
}
