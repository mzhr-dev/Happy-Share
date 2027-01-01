import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { chatTime, EVENT_ICON, type ChatEvent } from "@shared/chat";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { useDecision } from "@/lib/use-decision";
import { DecisionChip, RequestButtons } from "./request-buttons";
import { HAIR, T } from "./ui";

/** A change in the group, between the messages: a quiet line, or a card when there's something to do. */
export function EventLine({ e, groupId, onChange }: { e: ChatEvent; groupId: string; onChange: () => void }) {
  const t = useTheme();
  if (e.request) return <RequestEvent e={e} r={e.request} groupId={groupId} onChange={onChange} />;
  const body = (
    <T size={13} color={t.slate500} center lh={1.4}>
      {EVENT_ICON[e.kind] ?? "•"}{" "}
      <T size={13} weight="600">
        {e.mine ? "You" : e.actor}
      </T>{" "}
      {e.text}
      <T size={12} color={t.slate400}>{`  ${chatTime(e.createdAt)}${e.path ? " ›" : ""}`}</T>
    </T>
  );
  const box = { maxWidth: "92%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 } as const;
  return (
    <View style={{ alignItems: "center", marginVertical: 6 }}>
      {e.path ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => (tap(), router.push(e.path as never))}
          style={({ pressed }) => [box, { borderWidth: HAIR, borderColor: t.rule, backgroundColor: pressed ? t.slate100 : "transparent" }]}
        >
          {body}
        </Pressable>
      ) : (
        <View style={box}>{body}</View>
      )}
    </View>
  );
}

function RequestEvent({ e, r, groupId, onChange }: { e: ChatEvent; r: NonNullable<ChatEvent["request"]>; groupId: string; onChange: () => void }) {
  const t = useTheme();
  const { decided, error, decide } = useDecision(groupId, r.id, onChange);
  const status = r.status !== "pending" ? r.status : decided;
  return (
    <View style={{ alignItems: "center", marginVertical: 8 }}>
      <View style={{ width: "100%", maxWidth: 384, borderRadius: 16, borderWidth: HAIR, borderColor: t.rule, backgroundColor: t.sheet, padding: 16 }}>
        <T size={14} lh={1.4}>
          <T size={14} weight="600">
            {e.mine ? "You" : e.actor}
          </T>{" "}
          {e.text}
          <T size={12} color={t.slate400}>{`  ${chatTime(e.createdAt)}`}</T>
        </T>
        {!status &&
          r.details.map((d, i) => (
            <T key={i} size={13} color={t.slate500}>
              {d}
            </T>
          ))}
        {status ? (
          <View style={{ marginTop: 10, flexDirection: "row" }}>
            <DecisionChip status={status} by={r.decidedBy} />
          </View>
        ) : (
          <RequestButtons canDecide={r.canDecide} isMine={r.isMine} error={error} decide={decide} />
        )}
      </View>
    </View>
  );
}
