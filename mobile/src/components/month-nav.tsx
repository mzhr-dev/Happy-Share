import { Pressable, View } from "react-native";
import { monthLabel, shiftMonth } from "@shared/report";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { HAIR, T } from "./ui";

/** ‹ January 2027 › */
export function MonthNav({ month, thisMonth, onChange }: { month: string; thisMonth: string; onChange: (m: string) => void }) {
  const t = useTheme();
  const btn = (label: string, go: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === "‹" ? "Previous month" : "Next month"}
      onPress={() => {
        tap();
        onChange(go);
      }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: HAIR, borderColor: t.slate300, backgroundColor: pressed ? t.slate100 : t.sheet, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.95 : 1 }] })}
    >
      <T size={20} weight="600" lh={1.1}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <View style={{ marginBottom: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      {btn("‹", shiftMonth(month, -1))}
      <T size={18} weight="700">
        {monthLabel(month)}
      </T>
      {month < thisMonth ? btn("›", shiftMonth(month, 1)) : <View style={{ width: 40 }} />}
    </View>
  );
}
