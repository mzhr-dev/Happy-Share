import { Pressable, View } from "react-native";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { T } from "./text";

export const GROUP_ICONS = ["🏠", "✈️", "🏖️", "🍽️", "🎉", "💼", "🎓", "🚗", "⚽", "🛒", "❤️", "👪", "🏕️", "🎮", "🐾", "💡"];

/** Pick an emoji for a group, or none (the group's first letter is shown). Nine per row, like the website. */
export function IconPicker({ value, onChange, letter = "A" }: { value: string; onChange: (v: string) => void; letter?: string }) {
  const t = useTheme();
  const options = ["", ...GROUP_ICONS];
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 }}>
      {options.map((o) => {
        const on = value === o;
        return (
          <View key={o || "none"} style={{ width: `${100 / 6}%`, padding: 4 }}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o ? `Icon ${o}` : "No icon, show the first letter"}
              onPress={() => {
                tap();
                onChange(o);
              }}
              style={({ pressed }) => ({ aspectRatio: 1, borderRadius: 16, borderWidth: 2, borderColor: on ? t.credit700 : pressed ? t.slate300 : "transparent", backgroundColor: on ? t.credit50 : t.slate100, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.95 : 1 }] })}
            >
              {o ? (
                <T size={20} lh={1.2}>
                  {o}
                </T>
              ) : (
                <T size={16} weight="600" color={t.credit800}>
                  {letter.slice(0, 1).toUpperCase() || "A"}
                </T>
              )}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
