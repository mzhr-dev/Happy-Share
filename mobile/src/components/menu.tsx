import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Segmented } from "./form";
import { Icon, type IconName } from "./icons";
import { ProfilePhoto } from "./photo";
import { HAIR, T } from "./ui";
import { tap } from "@/lib/haptics";
import { setLockEnabled } from "@/lib/lock";
import { turnOffPush } from "@/lib/push";
import { useSession } from "@/lib/session";
import { useTheme, useThemeChoice, type ThemeChoice } from "@/lib/theme";

const native = Platform.OS !== "web";

/**
 * A minimal two-line menu button: a long line over a shorter one. While the
 * menu is open the lines turn into a cross.
 */
export function MenuButton({ open, onPress, badge }: { open: boolean; onPress: () => void; badge?: boolean }) {
  const t = useTheme();
  const k = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(k, { toValue: open ? 1 : 0, duration: 260, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: native }).start();
  }, [open, k]);
  const line = { position: "absolute" as const, height: 2, borderRadius: 1, backgroundColor: t.ink, left: 11 };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? "Close menu" : "Open menu"}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: pressed ? t.slate100 : "transparent", transform: [{ scale: pressed ? 0.92 : 1 }] })}
    >
      <Animated.View
        style={[
          line,
          { width: 18, top: 15 },
          { transform: [{ translateY: k.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }, { rotate: k.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] }) }] },
        ]}
      />
      <Animated.View
        style={[
          line,
          { width: 18, top: 23 },
          {
            transform: [
              { translateY: k.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
              { translateX: k.interpolate({ inputRange: [0, 1], outputRange: [-3, 0] }) },
              { scaleX: k.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
              { rotate: k.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-45deg"] }) },
            ],
          },
        ]}
      />
      {badge && !open ? <View style={{ position: "absolute", right: 7, top: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: t.debit600, borderWidth: 1.5, borderColor: t.sheet }} /> : null}
    </Pressable>
  );
}

/** The home screen's side menu: who you are, the main places, appearance and sign out. */
export function MenuDrawer({ open, onClose, name, email, unread }: { open: boolean; onClose: () => void; name: string; email: string; unread?: number }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { signOut, getToken } = useSession();
  const { choice, setChoice } = useThemeChoice();
  const panel = Math.min(340, Math.round(width * 0.86));
  const [shown, setShown] = useState(open);
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (open) {
      setShown(true);
      Animated.timing(x, { toValue: 1, duration: 300, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: native }).start();
    } else if (shown) {
      Animated.timing(x, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => setShown(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const go = (path: Parameters<typeof router.push>[0]) => {
    onClose();
    setTimeout(() => router.push(path), 120);
  };

  if (!shown) return null;
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(8,16,10,0.45)", opacity: x }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          right: 0,
          width: panel,
          backgroundColor: t.sheet,
          borderTopLeftRadius: 24,
          borderBottomLeftRadius: 24,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 16,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 24,
          elevation: 16,
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [panel + 24, 0] }) }],
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate100 : t.slate50 })}
          >
            <Icon name="close" size={20} color={t.ink} />
          </Pressable>
        </View>

        <Pressable onPress={() => go("/account")} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 4, opacity: pressed ? 0.7 : 1 })}>
          <ProfilePhoto name={name} size={52} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={18} weight="600" numberOfLines={1}>
              {name || " "}
            </T>
            <T size={13} color={t.slate500} numberOfLines={1}>
              {email || " "}
            </T>
          </View>
        </Pressable>

        <View style={{ height: HAIR, backgroundColor: t.rule, marginVertical: 12 }} />

        <View style={{ gap: 2 }}>
          <Item icon="person" label="Your account" onPress={() => go("/account")} />
          <Item icon="bell" label="Notifications" count={unread} onPress={() => go("/notifications")} />
          <Item icon="people" label="New group" onPress={() => go("/groups/new")} />
          <Item icon="addPerson" label="Add a loan person" onPress={() => go("/loans/new")} />
        </View>

        <View style={{ height: HAIR, backgroundColor: t.rule, marginVertical: 12 }} />

        <View style={{ gap: 10, paddingHorizontal: 4 }}>
          <T size={13} weight="500" color={t.slate500}>
            Appearance
          </T>
          <Segmented<ThemeChoice>
            size="sm"
            value={choice}
            onChange={setChoice}
            options={[
              { value: "system", label: "Auto" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </View>

        <View style={{ flex: 1 }} />

        <Item
          icon="logout"
          label="Sign out"
          danger
          onPress={async () => {
            onClose();
            await setLockEnabled(false);
            await turnOffPush(getToken, false);
            await signOut();
            router.replace("/");
          }}
        />
      </Animated.View>
    </Modal>
  );
}

function Item({ icon, label, onPress, count, danger }: { icon: IconName; label: string; onPress: () => void; count?: number; danger?: boolean }) {
  const t = useTheme();
  const color = danger ? t.debit600 : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: pressed ? t.slate100 : "transparent" })}
    >
      <Icon name={icon} size={21} color={danger ? t.debit600 : t.slate600} />
      <T size={16} weight="500" color={color} style={{ flex: 1 }}>
        {label}
      </T>
      {count ? (
        <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: t.debit600, alignItems: "center", justifyContent: "center" }}>
          <T size={11} weight="700" color="#fff" ls={0}>
            {count > 9 ? "9+" : count}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}
