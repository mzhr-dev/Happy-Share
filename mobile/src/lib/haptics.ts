import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/** A small tap felt in the hand, like the website's haptic(). */
export function tap(strong = false) {
  if (Platform.OS === "web") return;
  Haptics.impactAsync(strong ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
export function success() {
  if (Platform.OS === "web") return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
