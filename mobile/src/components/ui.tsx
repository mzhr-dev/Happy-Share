import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { formatMoney } from "@shared/money";
import { tap } from "@/lib/haptics";
import { useTheme, type Palette } from "@/lib/theme";
import { Icon, type IconName } from "./icons";
import { T } from "./text";

export { T } from "./text";
export { Icon } from "./icons";

/** 1px lines, as on the website. */
export const HAIR = 1;

/** The Paynest mark: a coin resting in a nest, in green (no box behind it). */
export function Logo({ word = true, size = 18 }: { word?: boolean; size?: number }) {
  const t = useTheme();
  const green = t.dark ? t.credit600 : t.credit700;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Svg width={32} height={22} viewBox="7 16 50 34">
        <G transform="translate(0 -4)">
          <Path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke={green} strokeWidth={6.5} strokeLinecap="round" />
          <Circle cx={32} cy={32.5} r={8.5} fill={green} />
        </G>
      </Svg>
      {word && (
        <T size={size} weight="600" ls={-0.02}>
          Paynest
        </T>
      )}
    </View>
  );
}

/** .card: rounded-2xl, 1px rule border, white sheet. */
export function Card({ children, style, onPress, pad }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void; pad?: number }) {
  const t = useTheme();
  const base: ViewStyle = { backgroundColor: t.sheet, borderColor: t.rule, borderWidth: HAIR, borderRadius: 16, ...(pad !== undefined ? { padding: pad } : null) };
  if (!onPress) return <View style={[base, style as ViewStyle]}>{children}</View>;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [base, style as ViewStyle, { overflow: "hidden" }, pressed && { backgroundColor: t.slate100, transform: [{ scale: 0.99 }] }]}
    >
      {children}
    </Pressable>
  );
}

/** A card holding rows separated by hairlines (the website's "card divide-y"). */
export function ListCard({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={[{ backgroundColor: t.sheet, borderColor: t.rule, borderWidth: HAIR, borderRadius: 16, overflow: "hidden" }, style]}>
      {items.map((c, i) => (
        <View key={i} style={i > 0 ? { borderTopWidth: HAIR, borderTopColor: t.rule } : undefined}>
          {c as React.ReactNode}
        </View>
      ))}
    </View>
  );
}

/** A tappable row inside a ListCard: grey when pressed, like a native list. */
export function Row({ children, onPress, style, onLongPress }: { children: React.ReactNode; onPress?: () => void; onLongPress?: () => void; style?: ViewStyle }) {
  const t = useTheme();
  const base: ViewStyle = { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => [base, style, pressed && { backgroundColor: t.slate100 }]}>
      {children}
    </Pressable>
  );
}

const AVATAR = (t: Palette) => [
  [t.credit100, t.credit800],
  [t.amber100, t.amber800],
  [t.sky100, t.sky800],
  [t.debit100, t.debit800],
  [t.violet100, t.violet800],
  [t.lime100, t.lime800],
  [t.orange100, t.orange800],
  [t.teal100, t.teal800],
];

/** Initials in a colour picked from the person's id (the same colour as on the website). */
export function Avatar({ name, id, size = "md" }: { name: string; id: string; size?: "sm" | "md" | "lg" | number }) {
  const t = useTheme();
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [bg, fg] = AVATAR(t)[h % 8];
  const px = typeof size === "number" ? size : size === "sm" ? 28 : size === "lg" ? 48 : 36;
  const fs = typeof size === "number" ? size * 0.38 : size === "sm" ? 11 : size === "lg" ? 16 : 14;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <View style={{ width: px, height: px, borderRadius: px / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <T size={fs} weight="600" color={fg} ls={0}>
        {initials || "?"}
      </T>
    </View>
  );
}

/** Green when someone is owed, red when they owe, grey when even. */
export function Balance({ amount, currency, size = 15, signed = true, weight = "600" }: { amount: number; currency: string; size?: number; signed?: boolean; weight?: "600" | "700" }) {
  const t = useTheme();
  const color = amount > 0 ? t.credit700 : amount < 0 ? t.debit700 : t.slate500;
  return (
    <T size={size} weight={weight} color={color} num ls={0}>
      {formatMoney(amount, currency, { signed })}
    </T>
  );
}

export function balanceLabel(amount: number) {
  return amount > 0 ? "gets back" : amount < 0 ? "owes" : "settled up";
}

/** The group's square tile: its emoji, or its first letter. */
export function GroupTile({ name, icon, size = "md" }: { name: string; icon: string; size?: "sm" | "md" }) {
  const t = useTheme();
  const px = size === "sm" ? 36 : 48;
  return (
    <View style={{ width: px, height: px, borderRadius: size === "sm" ? 12 : 16, backgroundColor: t.credit50, alignItems: "center", justifyContent: "center" }}>
      {icon ? <T size={size === "sm" ? 18 : 24} lh={1.2}>{icon}</T> : <T size={size === "sm" ? 14 : 18} weight="600" color={t.credit800}>{name[0]?.toUpperCase()}</T>}
    </View>
  );
}

/** The round back arrow at the top left of inner screens. */
export function BackButton({ fallback = "/home" }: { fallback?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback as never))}
      style={({ pressed }) => ({
        marginLeft: -4,
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: HAIR,
        borderColor: t.rule,
        backgroundColor: pressed ? t.slate100 : t.sheet,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pressed ? 0.9 : 1 }],
        shadowColor: t.shadow,
        shadowOpacity: 0.06,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      })}
    >
      <Icon name="back" size={20} color={t.ink} stroke={2.4} />
    </Pressable>
  );
}

/** Top bar of inner screens: back button, title, optional subtitle and right-hand buttons. */
export function PageHeader({ title, subtitle, right, back = true, fallback }: { title: string; subtitle?: string; right?: React.ReactNode; back?: boolean; fallback?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.sheet, borderBottomColor: t.rule, borderBottomWidth: HAIR, zIndex: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 }}>
        {back && <BackButton fallback={fallback} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={18} weight="600" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T size={12} color={t.slate500} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}

/** A round icon button for page headers (⋯, bell, share). */
export function IconButton({ name, onPress, label, color, badge }: { name: IconName; onPress: () => void; label: string; color?: string; badge?: number }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate100 : "transparent", transform: [{ scale: pressed ? 0.9 : 1 }] })}
    >
      <Icon name={name} size={22} color={color ?? t.ink} />
      {badge ? (
        <View style={{ position: "absolute", right: 2, top: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: t.debit600, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: t.sheet }}>
          <T size={10} weight="700" color="#fff" lh={1.1} ls={0}>
            {badge > 9 ? "9+" : badge}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Scrolling page body with pull-to-refresh, the website's max-w-2xl column and room for a bottom button. */
export function Screen({
  children,
  refreshing,
  onRefresh,
  bottom = 32,
  pad = 16,
  ...rest
}: ScrollViewProps & { children: React.ReactNode; refreshing?: boolean; onRefresh?: () => void; bottom?: number; pad?: number }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 16, paddingBottom: insets.bottom + bottom, width: "100%", maxWidth: 672, alignSelf: "center" }}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[t.credit700]} tintColor={t.credit700} progressBackgroundColor={t.sheet} /> : undefined}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

/** A full page: background + header + body. */
export function Page({ children, bg }: { children: React.ReactNode; bg?: string }) {
  const t = useTheme();
  return <View style={{ flex: 1, backgroundColor: bg ?? t.paper }}>{children}</View>;
}

type BtnKind = "primary" | "secondary" | "danger" | "dangerSolid" | "ghost";
/** Pill buttons that press in when tapped (.btn-primary, .btn-secondary, .btn-danger). */
export function Button({
  label,
  onPress,
  kind = "primary",
  busy,
  busyLabel,
  disabled,
  icon,
  size = "md",
  style,
  full = true,
  shadow,
}: {
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  icon?: IconName;
  size?: "sm" | "md" | "lg";
  style?: ViewStyle;
  full?: boolean;
  shadow?: boolean;
}) {
  const t = useTheme();
  const look: Record<BtnKind, { bg: string; fg: string; border?: string; pressed: string }> = {
    primary: { bg: t.credit700, fg: t.onAccent, pressed: t.credit800 },
    secondary: { bg: t.sheet, fg: t.ink, border: t.slate300, pressed: t.slate100 },
    danger: { bg: t.sheet, fg: t.debit700, border: t.debit200, pressed: t.debit50 },
    dangerSolid: { bg: t.debit700, fg: "#fff", pressed: t.debit800 },
    ghost: { bg: "transparent", fg: t.slate600, pressed: t.slate100 },
  };
  const l = look[kind];
  const py = size === "sm" ? 8 : size === "lg" ? 16 : 12;
  const fs = size === "sm" ? 14 : size === "lg" ? 17 : 16;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          borderRadius: 999,
          paddingHorizontal: 20,
          paddingVertical: py,
          minHeight: py * 2 + fs * 1.4,
          backgroundColor: pressed ? l.pressed : l.bg,
          borderWidth: l.border ? HAIR : 0,
          borderColor: l.border,
          opacity: off ? 0.6 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          ...(full ? { alignSelf: "stretch" } : { alignSelf: "flex-start" }),
        },
        shadow && { shadowColor: t.credit700, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={l.fg} /> : icon ? <Icon name={icon} size={fs + 2} color={l.fg} stroke={2.4} /> : null}
      <T size={fs} weight="600" color={l.fg} ls={0}>
        {busy && busyLabel ? busyLabel : label}
      </T>
    </Pressable>
  );
}

/** The big green button pinned to the bottom of the home and group screens. */
export function BottomAction({ label, onPress, icon = "plus", busy }: { label: string; onPress: () => void; icon?: IconName | null; busy?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={t.paper} stopOpacity={1} />
            <Stop offset="0.5" stopColor={t.paper} stopOpacity={0.95} />
            <Stop offset="1" stopColor={t.paper} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
      </Svg>
      <View style={{ paddingTop: 32, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom + 8), width: "100%", maxWidth: 672, alignSelf: "center" }}>
        <Button label={label} icon={icon ?? undefined} onPress={onPress} size="lg" shadow disabled={busy} />
      </View>
    </View>
  );
}

/** .section-title */
export function SectionTitle({ children, right, style }: { children: React.ReactNode; right?: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 }, style]}>
      <T size={17} weight="600">
        {children}
      </T>
      {right}
    </View>
  );
}

/** The grey heading over a group of rows ("text-sm font-semibold text-slate-500"). */
export function GroupLabel({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <T size={14} weight="600" color={t.slate500} style={{ marginBottom: 8, paddingHorizontal: 4 }}>
      {children}
    </T>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: React.ReactNode }) {
  const t = useTheme();
  return (
    <Card style={{ alignItems: "center", paddingHorizontal: 24, paddingVertical: 48 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
        <T size={30} lh={1.2}>
          {icon}
        </T>
      </View>
      <T size={16} weight="600" center>
        {title}
      </T>
      {children ? (
        <T size={14} color={t.slate500} center style={{ marginTop: 4 }}>
          {children}
        </T>
      ) : null}
    </Card>
  );
}

/** Red box for a failed save (FormError on the website). */
export function FormError({ error, style }: { error?: string | null; style?: ViewStyle }) {
  const t = useTheme();
  if (!error) return null;
  return (
    <View accessibilityRole="alert" style={[{ borderRadius: 12, borderWidth: HAIR, borderColor: t.debit200, backgroundColor: t.debit50, paddingHorizontal: 14, paddingVertical: 10 }, style]}>
      <T size={14} color={t.debit800}>
        {error}
      </T>
    </View>
  );
}

type Tone = "amber" | "sky" | "credit" | "debit" | "slate";
/** A coloured notice bar (approvals waiting, request sent, ...). */
export function Notice({ tone, children, onPress, action }: { tone: Tone; children: React.ReactNode; onPress?: () => void; action?: string }) {
  const t = useTheme();
  const c = {
    amber: [t.amber50, t.amber200, t.amber900],
    sky: [t.sky50, t.sky200, t.sky800],
    credit: [t.credit50, t.credit100, t.credit800],
    debit: [t.debit50, t.debit200, t.debit800],
    slate: [t.slate100, t.rule, t.slate600],
  }[tone];
  const body = (
    <>
      <T size={14} color={c[2]} style={{ flex: 1 }}>
        {children}
      </T>
      {action ? (
        <T size={14} weight="600" color={c[2]}>
          {action}
        </T>
      ) : null}
    </>
  );
  const style: ViewStyle = { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: HAIR, borderColor: c[1], backgroundColor: c[0], paddingHorizontal: 16, paddingVertical: 12 };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.8 }]}>
      {body}
    </Pressable>
  );
}

/** A small rounded label ("Admin", "Paused"...). */
export function Chip({ label, tone = "slate" }: { label: string; tone?: Tone | "violet" }) {
  const t = useTheme();
  const c = {
    amber: [t.amber100, t.amber800],
    sky: [t.sky100, t.sky800],
    credit: [t.credit50, t.credit800],
    debit: [t.debit50, t.debit700],
    slate: [t.slate100, t.slate600],
    violet: [t.violet100, t.violet800],
  }[tone];
  return (
    <View style={{ borderRadius: 999, backgroundColor: c[0], paddingHorizontal: 8, paddingVertical: 2 }}>
      <T size={12} weight="600" color={c[1]} ls={0}>
        {label}
      </T>
    </View>
  );
}

function Pulse({ style }: { style: ViewStyle }) {
  const t = useTheme();
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== "web" }), Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: Platform.OS !== "web" })]));
    a.start();
    return () => a.stop();
  }, [v]);
  return <Animated.View style={[{ backgroundColor: t.slate200, borderRadius: 6, opacity: v }, style]} />;
}

/** Grey placeholder blocks while a screen loads (the website's <Skeleton>). */
export function Skeleton({ variant = "list", header = true }: { variant?: "page" | "group" | "list"; header?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.paper }} accessibilityLabel="Loading">
      {header && (
        <View style={{ paddingTop: insets.top, backgroundColor: t.sheet, borderBottomWidth: HAIR, borderBottomColor: t.rule }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, minHeight: 64 }}>
            <Pulse style={{ width: 40, height: 40, borderRadius: 20 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <Pulse style={{ height: 16, width: 160 }} />
              <Pulse style={{ height: 12, width: 96 }} />
            </View>
          </View>
        </View>
      )}
      <View style={{ padding: 16, gap: 16, width: "100%", maxWidth: 672, alignSelf: "center" }}>
        {variant === "group" && <Pulse style={{ height: 144, borderRadius: 24 }} />}
        {variant !== "page" && <Pulse style={{ height: 40, borderRadius: 12 }} />}
        <ListCard>
          {Array.from({ length: variant === "page" ? 3 : 5 }, (_, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
              <Pulse style={{ width: 36, height: 36, borderRadius: 18 }} />
              <View style={{ flex: 1, gap: 6 }}>
                <Pulse style={{ height: 14, width: "66%" }} />
                <Pulse style={{ height: 12, width: "33%" }} />
              </View>
              <Pulse style={{ height: 16, width: 56 }} />
            </View>
          ))}
        </ListCard>
      </View>
    </View>
  );
}

/** Shown when a screen couldn't load and has nothing cached. */
export function LoadError({ error, onRetry, title = "Couldn't load" }: { error: string; onRetry: () => void; title?: string }) {
  return (
    <Page>
      <PageHeader title={title} />
      <Screen>
        <EmptyState icon="📡" title={error}>
          {" "}
        </EmptyState>
        <View style={{ height: 16 }} />
        <Button label="Try again" kind="secondary" onPress={onRetry} />
      </Screen>
    </Page>
  );
}

/** Small grey chevron at the end of a tappable row. */
export function Chevron() {
  const t = useTheme();
  return <Icon name="forward" size={16} color={t.slate300} />;
}

/** "rounded-xl bg-slate-100" icon square used in settings rows. */
export function RowIcon({ name, danger }: { name: IconName; danger?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: danger ? t.debit50 : t.slate100, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={18} color={danger ? t.debit600 : t.slate600} />
    </View>
  );
}
