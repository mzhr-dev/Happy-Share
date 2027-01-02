import { router } from "expo-router";
import { Pressable, View } from "react-native";
import type { IconName } from "@/components/icons";
import { Icon } from "@/components/icons";
import { T } from "@/components/text";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

export type Tab = "ledger" | "staff" | "repeating";

/** The office's own sections, under its name. Also drawn while it loads. */
export function Tabs({ id, tab, manages, meId, unread }: { id: string; tab: Tab; manages: boolean; meId: string; unread?: number }) {
  const t = useTheme();
  const go = (key: Tab) => router.setParams({ tab: key });
  const tabs: { key: string; label: string; icon: IconName; on?: boolean; badge?: number; go: () => void }[] = [
    { key: "ledger", label: manages ? "Ledger" : "Overview", icon: "receipt", on: tab === "ledger", go: () => go("ledger") },
    ...(manages
      ? [
          { key: "staff", label: "Staff", icon: "people" as const, on: tab === "staff", go: () => go("staff") },
          { key: "repeating", label: "Repeating", icon: "repeat" as const, on: tab === "repeating", go: () => go("repeating") },
        ]
      : [{ key: "pay", label: "My pay", icon: "person" as const, go: () => router.push(`/groups/${id}/salary/${meId}`) }]),
    { key: "chat", label: "Chat", icon: "chat", badge: unread, go: () => router.push(`/groups/${id}/chat`) },
  ];
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: t.sheet, borderBottomWidth: 1, borderBottomColor: t.rule, paddingHorizontal: 8 }}>
      {tabs.map((x) => {
        const color = x.on ? t.credit700 : t.slate500;
        return (
          <Pressable
            key={x.key}
            accessibilityRole="tab"
            accessibilityLabel={x.badge ? `${x.label}, ${x.badge} unread` : x.label}
            accessibilityState={{ selected: !!x.on }}
            onPress={() => {
              tap();
              x.go();
            }}
            style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 2, paddingTop: 8, paddingBottom: 9, opacity: pressed ? 0.6 : 1 })}
          >
            <View>
              <Icon name={x.icon} size={20} color={color} />
              {!!x.badge && (
                <View style={{ position: "absolute", top: -5, left: 12, minWidth: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: t.credit700, alignItems: "center" }}>
                  <T size={11} weight="700" color={t.onAccent} ls={0} lh={1.6}>
                    {x.badge > 99 ? "99+" : x.badge}
                  </T>
                </View>
              )}
            </View>
            <T size={13} weight="600" color={color} numberOfLines={1}>
              {x.label}
            </T>
            {x.on && <View style={{ position: "absolute", left: 12, right: 12, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: t.credit700 }} />}
          </Pressable>
        );
      })}
    </View>
  );
}
