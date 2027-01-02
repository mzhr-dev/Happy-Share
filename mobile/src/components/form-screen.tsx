import { View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "@/lib/keyboard";
import { useTheme } from "@/lib/theme";
import { Button, FormError, Page, PageHeader, Screen } from "./ui";

/**
 * A form with its Save button pinned at the bottom. The button (and any message about what's missing)
 * rides up above the keyboard, and the form gets the same room at its end so every field can be scrolled into view.
 */
export function FormScreen({ title, subtitle, children, label, onSave, busy, error, fallback }: { title: string; subtitle?: string; children: React.ReactNode; label: string; onSave: () => void; busy: boolean; error?: string; fallback?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const lift = useAnimatedStyle(() => ({ height: Math.max(keyboard.value, insets.bottom) }));
  const room = useAnimatedStyle(() => ({ height: keyboard.value }));
  return (
    <Page>
      <PageHeader title={title} subtitle={subtitle} fallback={fallback} />
      <Screen bottom={24}>
        {children}
        <Animated.View style={room} />
      </Screen>
      <View style={{ borderTopWidth: 1, borderTopColor: t.rule, backgroundColor: t.paper }}>
        <View style={{ width: "100%", maxWidth: 672, alignSelf: "center", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 10 }}>
          <FormError error={error} />
          <Button label={label} onPress={onSave} size="lg" shadow disabled={busy} />
        </View>
        <Animated.View style={lift} />
      </View>
    </Page>
  );
}
