import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTheme } from "@/lib/theme";
import type { Decision } from "@/lib/use-decision";
import { useConfirm } from "./sheet";
import { Button, FormError, HAIR, T } from "./ui";

/** Approve / Reject for admins and managers, Take back for the person who asked. */
export function RequestButtons({ canDecide, isMine, error, decide }: { canDecide: boolean; isMine: boolean; error: string; decide: (d: Decision) => void }) {
  const t = useTheme();
  const confirm = useConfirm();
  if (!canDecide && !isMine) return null;
  // The sheet closes at once: the answer shows on the card, not in the sheet.
  const ask = (message: string, confirmLabel: string, d: Decision) => confirm({ message, confirmLabel, run: async () => void decide(d) });
  return (
    <View style={{ marginTop: 12, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 12 }}>
      <FormError error={error} style={{ marginBottom: 8 }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }}>
        {canDecide ? (
          <>
            <Button label="Reject" kind="danger" size="sm" full={false} onPress={() => ask("Reject this change? Nothing in the group will change.", "Reject", "rejected")} />
            <Button label="Approve" size="sm" full={false} onPress={() => decide("approved")} />
          </>
        ) : (
          <Button label="Take back" kind="secondary" size="sm" full={false} onPress={() => ask("Take back this request?", "Take back", "cancelled")} />
        )}
      </View>
    </View>
  );
}

export function DecisionChip({ status, by }: { status: string; by?: string | null }) {
  const t = useTheme();
  const [bg, fg, word] = status === "approved" ? [t.credit100, t.credit800, "✓ Approved"] : status === "rejected" ? [t.debit100, t.debit800, "Rejected"] : [t.slate100, t.slate600, "Taken back"];
  return (
    <Animated.View entering={FadeIn.duration(150)} accessibilityLiveRegion="polite" style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: bg }}>
      <T size={12} weight="600" color={fg} ls={0}>
        {word}
        {by && status !== "cancelled" ? ` by ${by}` : ""}
      </T>
    </Animated.View>
  );
}
