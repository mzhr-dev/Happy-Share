import { useRef } from "react";
import { Pressable } from "react-native";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { useConfirm } from "./sheet";
import { T } from "./text";

/** Swipe a row left to show a red Delete button (asks first), like a phone's mail app. */
export function SwipeRow({
  children,
  message,
  onDelete,
  label = "Delete",
}: {
  children: React.ReactNode;
  message: string;
  onDelete: () => Promise<{ ok: boolean; error?: string } | void>;
  label?: string;
}) {
  const t = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  const confirm = useConfirm();
  return (
    <Swipeable
      ref={ref}
      friction={1.6}
      rightThreshold={46}
      overshootRight={false}
      onSwipeableWillOpen={() => tap()}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            ref.current?.close();
            confirm({ message, confirmLabel: label, run: onDelete });
          }}
          style={({ pressed }) => ({ width: 92, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.debit800 : t.debit700 })}
        >
          <T size={15} weight="600" color="#fff">
            {label}
          </T>
        </Pressable>
      )}
    >
      {children}
    </Swipeable>
  );
}
