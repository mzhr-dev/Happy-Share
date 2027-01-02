import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { formatMoney, toMajorString } from "@shared/money";
import type { SharedBook } from "@shared/salary";
import { Button, HAIR, ListCard, Row, SectionTitle, T } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

const FIRST = 5;

/** What one person has with the others: every expense split between people and every payment, apart from their pay. */
export function SharedExpenses({ b, groupId, memberId, currency, isMe, meId }: { b: SharedBook; groupId: string; memberId: string; currency: string; isMe: boolean; meId?: string }) {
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
            {b.balance < 0 ? (isMe ? "You owe" : "Owes") : b.balance > 0 ? (isMe ? "You get back" : "Gets back") : "Settled up"}
          </T>
          <T size={32} weight="600" color={b.balance < 0 ? t.debit700 : b.balance > 0 ? t.credit700 : t.ink} num lh={1.1} style={{ marginTop: 4 }} adjustsFontSizeToFit numberOfLines={1}>
            {m(Math.abs(b.balance))}
          </T>
          <T size={13} color={t.slate500} style={{ marginTop: 8 }}>
            From expenses split between people. It&apos;s kept apart from pay.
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
        {b.transfers.map((x) => (
          <Row key={x.from + x.to} style={{ paddingVertical: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={15}>
                <T size={15} weight="600">
                  {x.from === meId ? "You" : x.fromName}
                </T>
                {x.from === meId ? " pay " : " pays "}
                <T size={15} weight="600">
                  {x.to === meId ? "you" : x.toName}
                </T>
              </T>
              <T size={15} weight="600" num ls={0}>
                {m(x.amount)}
              </T>
            </View>
            <Button label="Mark as paid" kind="secondary" full={false} onPress={() => router.push(`/groups/${groupId}/settle?from=${x.from}&to=${x.to}&amount=${toMajorString(x.amount)}`)} />
          </Row>
        ))}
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
