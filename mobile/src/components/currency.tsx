import { useState } from "react";
import { Pressable, View } from "react-native";
import { CURRENCIES } from "@shared/money";
import { useTheme } from "@/lib/theme";
import { Select } from "./form";
import { Icon } from "./icons";
import { T } from "./text";

export const currencyOptions = Object.entries(CURRENCIES).map(([code, c]) => ({ value: code, label: c.label }));

/** "Currency: US dollar" folded away in a pale box, as on the website's new group / new person forms. */
export function CurrencyDisclosure({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderRadius: 12, backgroundColor: t.paper, paddingHorizontal: 16, paddingVertical: 12 }}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingVertical: 2 }}>
        <T size={14} weight="600" color={t.slate600} style={{ flex: 1 }}>
          Currency: {CURRENCIES[value]?.label}
        </T>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }], opacity: 0.7 }}>
          <Icon name="chevronDown" size={18} color={t.slate600} />
        </View>
      </Pressable>
      {open && (
        <View style={{ marginTop: 12 }}>
          <Select title="Currency" value={value} onChange={onChange} options={currencyOptions} />
        </View>
      )}
    </View>
  );
}
