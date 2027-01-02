import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { formatMoney } from "@shared/money";
import type { SharedBook } from "@shared/salary";
import { HAIR, ListCard, Row, SectionTitle, T } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

const FIRST = 5;

/** An admin's side of expenses split between people. Staff see theirs in their pay. */
export function SharedExpenses({ b, groupId, memberId, currency, isMe }: { b: SharedBook; groupId: string; memberId: string; currency: string; isMe: boolean }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const m = (n: number) => formatMoney(n, currency);
  const sums = [
    { label: isMe ? "Your part of expenses" : "Their part of expenses", value: b.totals.share },
    { label: "Paid for shared expenses", value: b.totals.paid },
    { label: "Paid back to others", value: b.totals.sent },
    { label: "Got back from others", value: b.totals.got },
  ].filter((x) => x.value > 0);
  const link = (label: string, onPress: () => void) => (
    <Row key={label} onPress={() => (tap(), onPress())} style={{ justifyContent: "center", paddingVertical: 14 }}>
      <T size={14} weight="600" color={t.credit700}>
        {label}
      </T>
    </Row>
  );
  return (
    <View>
      <SectionTitle style={{ marginBottom: 8 }}>Shared expenses</SectionTitle>
      <ListCard>
        <View style={{ padding: 20 }}>
          <T size={15} color={t.slate600}>
            {isMe ? "You're an admin, so what you paid counts as paid by the office." : "An admin's payments count as paid by the office."} Everyone else&apos;s part comes off their own pay.
          </T>
          <View style={{ marginTop: 16, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 8 }}>
            {sums.map((x) => (
              <View key={x.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                <T size={15} color={t.slate600} style={{ flex: 1 }}>
                  {x.label}
                </T>
                <T size={15} weight="600" num ls={0}>
                  {m(x.value)}
                </T>
              </View>
            ))}
          </View>
        </View>
        {(all ? b.lines : b.lines.slice(0, FIRST)).map((l) => {
          const expense = l.kind === "expense";
          return (
            <Row key={l.kind + l.id} onPress={expense ? () => router.push(`/groups/${groupId}/expenses/${l.id}`) : undefined} style={{ paddingVertical: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
                <T size={20} lh={1.2}>
                  {expense ? l.icon : "🤝"}
                </T>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={16} weight="500" numberOfLines={1}>
                  {expense ? l.description : l.kind === "sent" ? `Paid ${l.other}` : `Got from ${l.other}`}
                </T>
                <T size={13} color={t.slate500} numberOfLines={1}>
                  {shortDate(l.date)}
                  {expense ? `, ${m(l.total)} in all${l.paid ? `, ${isMe ? "you" : "they"} paid ${l.paid === l.total ? "it" : m(l.paid)}` : ""}` : l.note ? `: ${l.note}` : ""}
                </T>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <T size={15} weight="600" num ls={0}>
                  {m(expense ? l.share : l.amount)}
                </T>
                {expense && (
                  <T size={12} color={t.slate500}>
                    {isMe ? "your part" : "their part"}
                  </T>
                )}
              </View>
            </Row>
          );
        })}
        {!all && b.lines.length > FIRST ? link(`Show all ${b.lines.length + b.hidden}`, () => setAll(true)) : null}
        {link("Statement to share", () => router.push(`/groups/${groupId}/statement/${memberId}?period=all`))}
      </ListCard>
    </View>
  );
}
