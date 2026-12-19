import { Image } from "expo-image";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { formatMoney } from "@/lib/money";
import { useTheme } from "@/lib/theme";

/** The Paynest mark: a coin resting in a nest, in green. */
export function Logo({ size = 22, word = true }: { size?: number; word?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Svg width={size * 1.47} height={size} viewBox="7 12 50 34">
        <Path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke={t.green} strokeWidth={6.5} strokeLinecap="round" />
        <Circle cx={32} cy={28.5} r={8.5} fill={t.green} />
      </Svg>
      {word && <Text style={{ fontSize: size * 0.9, fontWeight: "700", color: t.ink, letterSpacing: -0.4 }}>Paynest</Text>}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const t = useTheme();
  const base: ViewStyle = { backgroundColor: t.sheet, borderColor: t.rule, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: 18 };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: t.chip }}
      style={({ pressed }) => [base, style, { overflow: "hidden", transform: [{ scale: pressed ? 0.985 : 1 }] }]}
    >
      {children}
    </Pressable>
  );
}

/** A money amount coloured by direction: green = you get back, red = you owe. */
export function Balance({ amount, currency, size = 15, signed = true }: { amount: number; currency: string; size?: number; signed?: boolean }) {
  const t = useTheme();
  const color = amount > 0 ? t.green : amount < 0 ? t.red : t.faint;
  return <Text style={{ fontSize: size, fontWeight: "700", color, fontVariant: ["tabular-nums"] }}>{formatMoney(amount, currency, { signed })}</Text>;
}

export function GroupTile({ name, icon, size = 48 }: { name: string; icon: string; size?: number }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: t.greenTint, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: icon ? size * 0.5 : size * 0.38, fontWeight: "700", color: t.greenText }}>{icon || name[0]?.toUpperCase()}</Text>
    </View>
  );
}

export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  const t = useTheme();
  if (photo) return <Image source={photo} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.greenTint, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: "700", color: t.greenText }}>{initials}</Text>
    </View>
  );
}

/** Top bar for inner screens: round back button and a title. */
export function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 8, paddingBottom: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: t.sheet, borderBottomColor: t.rule, borderBottomWidth: StyleSheet.hairlineWidth * 2 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/groups"))}
        hitSlop={8}
        style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.rule, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.chip : t.sheet })}
      >
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="M15 5l-7 7 7 7" fill="none" stroke={t.ink} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 19, fontWeight: "700", color: t.ink, letterSpacing: -0.3 }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, color: t.soft }}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

export function Loading() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.paper }}>
      <ActivityIndicator color={t.green} />
    </View>
  );
}

export function ErrorNote({ text }: { text: string }) {
  const t = useTheme();
  return <Text style={{ marginBottom: 16, padding: 14, borderRadius: 14, backgroundColor: t.redTint, color: t.red, fontSize: 15 }}>{text}</Text>;
}

export function PrimaryButton({ label, onPress, busy }: { label: string; onPress: () => void; busy?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => ({ height: 54, borderRadius: 27, backgroundColor: t.green, alignItems: "center", justifyContent: "center", opacity: busy ? 0.7 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      {busy ? <ActivityIndicator color={t.onGreen} /> : <Text style={{ color: t.onGreen, fontSize: 17, fontWeight: "700" }}>{label}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ height: 54, borderRadius: 27, borderWidth: 1, borderColor: t.rule, backgroundColor: pressed ? t.chip : t.sheet, alignItems: "center", justifyContent: "center" })}
    >
      <Text style={{ color: t.ink, fontSize: 17, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
