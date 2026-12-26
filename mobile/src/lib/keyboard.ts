import { useEffect } from "react";
import { Keyboard, Platform } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * How much of the bottom of the screen the keyboard covers, animated.
 * Follows the phone's own "keyboard shown / hidden" events. Reanimated's
 * useAnimatedKeyboard remembered the old height when a screen was closed with
 * the keyboard up, and left that gap in the next screen that used it.
 */
export function useKeyboardHeight() {
  const insets = useSafeAreaInsets();
  const height = useSharedValue(0);
  // Android reports the height without the navigation bar under it.
  const extra = Platform.OS === "android" ? insets.bottom : 0;
  useEffect(() => {
    const to = (h: number) => {
      height.value = withTiming(h > 0 ? h + extra : 0, { duration: 160, easing: Easing.out(Easing.quad) });
    };
    const ios = Platform.OS === "ios";
    const shown = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => to(e.endCoordinates.height));
    const hidden = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => to(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [height, extra]);
  return height;
}
