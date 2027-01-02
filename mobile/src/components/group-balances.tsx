import { router } from "expo-router";
import { View } from "react-native";
import { formatMoney, toMajorString } from "@shared/money";
import type { GroupResponse } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { Avatar, Balance, Button, Card, Chevron, ListCard, Row, SectionTitle, T } from "./ui";

export type GroupCtx = { data: GroupResponse; id: string; cur: string; meId: string; name: (mid: string) => string };

export const settleHref = (id: string, tr?: { from: string; to: string; amount: number }) =>
  tr ? `/groups/${id}/settle?from=${tr.from}&to=${tr.to}&amount=${toMajorString(tr.amount)}` : `/groups/${id}/settle`;

/** What clears everything, and each person's balance. */
export function Balances({ data, meId, id, cur, name }: GroupCtx) {
  const t = useTheme();
  const people = data.members.filter((m) => !data.own || m.id === meId).filter((m) => m.active || m.balance !== 0).sort((a, b) => b.balance - a.balance);
  return (
    <View style={{ gap: 24 }}>
      <View>
        <SectionTitle style={{ marginBottom: 4 }}>To settle up</SectionTitle>
        {data.transfers.length === 0 ? (
          <Card style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
            <T size={15} color={t.slate600} center>
              {data.own ? "✅ You're settled up." : "✅ Everyone is settled up. Nobody owes anything."}
            </T>
          </Card>
        ) : (
          <>
            <T size={14} color={t.slate500} style={{ marginBottom: 8 }}>
              {data.own ? "What clears your balance." : "The fewest payments that clear everything."} Tap “Mark as paid” once the money is handed over.
            </T>
            <ListCard>
              {data.transfers.map((x, i) => {
                const mine = x.from === meId || x.to === meId;
                return (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: mine ? (t.dark ? t.credit50 : "#f5fcf1") : undefined }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T size={15}>
                        <T size={15} weight="600">
                          {name(x.from)}
                        </T>
                        {x.from === meId ? " pay " : " pays "}
                        <T size={15} weight="600">
                          {name(x.to) === "You" ? "you" : name(x.to)}
                        </T>
                      </T>
                      <T size={16} weight="700" num ls={0}>
                        {formatMoney(x.amount, cur)}
                      </T>
                    </View>
                    <Button label="Mark as paid" kind="secondary" size="sm" full={false} style={{ paddingHorizontal: 12 }} onPress={() => router.push(settleHref(id, x) as never)} />
                  </View>
                );
              })}
            </ListCard>
          </>
        )}
      </View>
      <View>
        <SectionTitle style={{ marginBottom: 4 }}>{data.own ? "You" : "Everyone"}</SectionTitle>
        <T size={14} color={t.slate500} style={{ marginBottom: 8 }}>
          {data.own ? "Tap for your statement: every expense and payment of yours, ready to share." : "Tap a person for their statement: every expense and payment, ready to share."}
        </T>
        <ListCard>
          {people.map((m) => (
            <Row key={m.id} onPress={() => (tap(), router.push(`/groups/${id}/statement/${m.id}`))} style={{ paddingVertical: 12 }}>
              <Avatar name={m.name} id={m.id} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={16} weight="500" numberOfLines={1}>
                  {m.name}
                  {m.id === meId ? <T size={16} color={t.slate400}> (you)</T> : null}
                </T>
                <T size={12} color={t.slate500}>
                  {m.balance > 0 ? "gets back" : m.balance < 0 ? "owes" : "settled up"} · statement
                </T>
              </View>
              <Balance amount={m.balance} currency={cur} />
              <Chevron />
            </Row>
          ))}
        </ListCard>
      </View>
    </View>
  );
}
