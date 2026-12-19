import { Pressable, View } from "react-native";
import { CURRENCIES } from "@shared/money";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { DateField, Field, Hint, Label } from "./form";
import { fontFor, T } from "./text";

export type Entry = { type: "gave" | "got"; amount: string; date: string; note: string };

/** "You gave" / "You got" switch, amount, date and note (adding a person, adding an amount). */
export function EntryFields({ value, onChange, currency, name, optional }: { value: Entry; onChange: (e: Entry) => void; currency: string; name: string; optional?: boolean }) {
  const t = useTheme();
  const who = name.trim().split(/\s+/)[0] || "them";
  const set = (patch: Partial<Entry>) => onChange({ ...value, ...patch });
  const options = [
    { key: "gave", title: "You gave", hint: `You lent ${who} money, or paid back` },
    { key: "got", title: "You got", hint: `You borrowed from ${who}, or got paid back` },
  ] as const;
  return (
    <View style={{ gap: 16 }}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 8 }}>
        {options.map((o) => {
          const on = value.type === o.key;
          const [border, bg, fg] = o.key === "gave" ? [t.debit700, t.debit50, t.debit800] : [t.credit700, t.credit50, t.credit800];
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                tap();
                set({ type: o.key });
              }}
              style={({ pressed }) => ({ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: on ? border : pressed ? t.slate300 : t.rule, backgroundColor: on ? bg : t.sheet, paddingHorizontal: 14, paddingVertical: 12 })}
            >
              <T size={16} weight="600" color={on ? fg : t.slate600}>
                {o.key === "gave" ? "↑" : "↓"} {o.title}
              </T>
              <T size={12} color={on ? fg : t.slate600} lh={1.35} style={{ marginTop: 2, opacity: 0.8 }}>
                {o.hint}
              </T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Label>Amount ({CURRENCIES[currency]?.symbol ?? currency})</Label>
          <Field value={value.amount} onChangeText={(v) => set({ amount: v })} keyboardType="decimal-pad" placeholder="0" style={{ fontSize: 18, fontFamily: fontFor("600"), fontVariant: ["tabular-nums"] }} />
        </View>
        <View style={{ flex: 1 }}>
          <Label>Date</Label>
          <DateField value={value.date} onChange={(v) => set({ date: v })} />
        </View>
      </View>
      {optional && <Hint style={{ marginTop: -8 }}>Leave the amount empty to only add the person for now.</Hint>}
      <View>
        <Label hint="(optional)">Note</Label>
        <Field value={value.note} onChangeText={(v) => set({ note: v })} maxLength={120} placeholder="e.g. for the car repair" />
      </View>
    </View>
  );
}
