import DateTimePicker from "@react-native-community/datetimepicker";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, Switch, TextInput, View, type LayoutChangeEvent, type TextInputProps, type ViewStyle, type TextInputInstance } from "react-native";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { Icon } from "./icons";
import { Sheet } from "./sheet";
import { fontFor, T } from "./text";
import { HAIR } from "./ui";

/** .label */
export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 8 }}>
      <T size={15} weight="600">
        {children}
        {hint ? <T size={14} weight="400" color={t.slate400}>{`  ${hint}`}</T> : null}
      </T>
    </View>
  );
}

export function Hint({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[{ marginTop: 6 }, style]}>
      <T size={13} color={t.slate500}>
        {children}
      </T>
    </View>
  );
}

/** .field: rounded-xl, slate-300 border, green border and soft ring when focused. */
export function Field({ prefix, big, style, ref, ...rest }: TextInputProps & { prefix?: string; big?: boolean; ref?: React.Ref<TextInputInstance> }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  const input = (
    <TextInput
      ref={ref}
      placeholderTextColor={t.slate400}
      selectionColor={t.credit700}
      cursorColor={t.credit700}
      {...rest}
      onFocus={(e) => {
        setFocus(true);
        rest.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        rest.onBlur?.(e);
      }}
      style={[
        {
          flex: 1,
          fontFamily: fontFor(big ? "600" : "400"),
          fontSize: big ? 24 : 16,
          color: t.ink,
          paddingVertical: big ? 12 : 12,
          paddingHorizontal: prefix ? 0 : 16,
          minHeight: big ? 56 : 48,
          ...(rest.multiline ? { textAlignVertical: "top", minHeight: 96 } : null),
          ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
        },
        style,
      ]}
    />
  );
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        borderWidth: HAIR,
        borderColor: focus ? t.credit700 : t.slate300,
        backgroundColor: t.sheet,
        paddingLeft: prefix ? 16 : 0,
        ...(focus ? { shadowColor: t.credit600, shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } } : null),
      }}
    >
      {prefix ? (
        <T size={big ? 24 : 16} weight={big ? "600" : "400"} color={t.slate400} style={{ marginRight: 6 }}>
          {prefix}
        </T>
      ) : null}
      {input}
    </View>
  );
}

/** A box that looks like a field and opens something when tapped (select, date). */
function FieldButton({ value, placeholder, onPress, icon = "chevronDown" }: { value: string; placeholder?: string; onPress: () => void; icon?: "chevronDown" | "calendar" }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderRadius: 12,
        borderWidth: HAIR,
        borderColor: pressed ? t.slate400 : t.slate300,
        backgroundColor: t.sheet,
        paddingHorizontal: 16,
        minHeight: 48,
      })}
    >
      <T size={16} color={value ? t.ink : t.slate400} style={{ flex: 1 }} numberOfLines={1}>
        {value || placeholder}
      </T>
      <Icon name={icon} size={18} color={t.slate500} />
    </Pressable>
  );
}

/** A dropdown: opens a bottom sheet with the choices. */
export function Select<V extends string>({ value, options, onChange, title, placeholder }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; title?: string; placeholder?: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <FieldButton value={options.find((o) => o.value === value)?.label ?? ""} placeholder={placeholder} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <View style={{ gap: 4 }}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  tap();
                  onChange(o.value);
                  setOpen(false);
                }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: on ? t.credit50 : pressed ? t.slate100 : "transparent" })}
              >
                <T size={16} weight={on ? "600" : "400"} color={on ? t.credit800 : t.ink} style={{ flex: 1 }}>
                  {o.label}
                </T>
                {on && <Icon name="check" size={18} color={t.credit700} stroke={2.6} />}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A date (yyyy-mm-dd), picked with the phone's calendar. */
export function DateField({ value, onChange, max }: { value: string; onChange: (v: string) => void; max?: boolean }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === "web") {
    return <Field value={value} onChangeText={onChange} placeholder="yyyy-mm-dd" />;
  }
  const d = new Date(`${value || todayISO()}T12:00:00`);
  return (
    <>
      <FieldButton value={value ? fmtDay(value) : ""} placeholder="Pick a date" icon="calendar" onPress={() => setOpen(true)} />
      {open && (
        <DateTimePicker
          value={d}
          mode="date"
          maximumDate={max ? new Date() : undefined}
          onChange={(e, picked) => {
            setOpen(false);
            if (e.type === "set" && picked) onChange(`${picked.getFullYear()}-${String(picked.getMonth() + 1).padStart(2, "0")}-${String(picked.getDate()).padStart(2, "0")}`);
          }}
        />
      )}
    </>
  );
}

/** An on/off switch row (Permissions, Fingerprint lock). */
export function Toggle({ value, onChange, label, hint, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable disabled={disabled} onPress={() => onChange(!value)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, opacity: disabled ? 0.6 : 1 }}>
      <View style={{ flex: 1 }}>
        <T size={15} weight="600">
          {label}
        </T>
        {hint ? (
          <T size={13} color={t.slate500} style={{ marginTop: 2 }}>
            {hint}
          </T>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(v) => {
          tap();
          onChange(v);
        }}
        trackColor={{ false: t.slate300, true: t.credit700 }}
        thumbColor="#ffffff"
        ios_backgroundColor={t.slate300}
      />
    </Pressable>
  );
}

/** A square tick box. */
export function Check({ on, size = 22 }: { on: boolean; size?: number }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: 6, borderWidth: on ? 0 : 1.5, borderColor: t.slate300, backgroundColor: on ? t.credit700 : t.sheet, alignItems: "center", justifyContent: "center" }}>
      {on && <Icon name="check" size={size - 6} color={t.onAccent} stroke={3} />}
    </View>
  );
}

/** Two or three choices in a grey pill with a sliding white thumb (the website's tabs). */
export function Segmented<V extends string>({ value, options, onChange, size = "md" }: { value: V; options: { value: V; label: string; badge?: number }[]; onChange: (v: V) => void; size?: "sm" | "md" }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useRef(new Animated.Value(idx)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: idx, useNativeDriver: Platform.OS !== "web", speed: 20, bounciness: 4 }).start();
  }, [idx, x]);
  const seg = w ? (w - 8) / options.length : 0;
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", borderRadius: 999, backgroundColor: t.slate100, padding: 4 }}>
      {seg > 0 && (
        <Animated.View
          style={{
            position: "absolute",
            top: 4,
            bottom: 4,
            left: 4,
            width: seg,
            borderRadius: 999,
            backgroundColor: t.dark ? t.slate300 : t.sheet,
            shadowColor: t.shadow,
            shadowOpacity: 0.12,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
            elevation: 2,
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, seg] }) }],
          }}
        />
      )}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) tap();
              onChange(o.value);
            }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: size === "sm" ? 6 : 8, paddingHorizontal: 12 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <T size={14} weight="600" color={on ? t.ink : t.slate500} ls={0}>
                {o.label}
              </T>
              {o.badge ? (
                <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: t.credit700, alignItems: "center", justifyContent: "center" }}>
                  <T size={11} weight="700" color={t.onAccent} lh={1.1} ls={0}>
                    {o.badge > 99 ? "99+" : o.badge}
                  </T>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Big tappable radio cards (role picker, gave/got). */
export function RadioCard({ on, onPress, title, hint, tone = "credit", disabled, left }: { on: boolean; onPress: () => void; title: string; hint?: string; tone?: "credit" | "debit"; disabled?: boolean; left?: React.ReactNode }) {
  const t = useTheme();
  const border = on ? (tone === "debit" ? t.debit600 : t.credit700) : t.rule;
  const bg = on ? (tone === "debit" ? t.debit50 : t.credit50) : t.sheet;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 2, borderColor: border, backgroundColor: bg, padding: 14, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      {left}
      <View style={{ flex: 1 }}>
        <T size={15} weight="600">
          {title}
        </T>
        {hint ? (
          <T size={13} color={t.slate500} style={{ marginTop: 2 }}>
            {hint}
          </T>
        ) : null}
      </View>
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 6 : 1.5, borderColor: on ? border : t.slate300, backgroundColor: t.sheet }} />
    </Pressable>
  );
}

/** Chips to pick one person (Who paid?). */
export function ChoiceChips<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={({ pressed }) => ({ borderRadius: 999, borderWidth: on ? 2 : HAIR, borderColor: on ? t.credit700 : t.slate300, backgroundColor: on ? t.credit50 : pressed ? t.slate100 : t.sheet, paddingHorizontal: on ? 15 : 16, paddingVertical: on ? 9 : 10, transform: [{ scale: pressed ? 0.95 : 1 }] })}
          >
            <T size={15} weight="600" color={on ? t.credit800 : t.slate700} ls={0}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Keeps a field focused-able by ref. */
export function useFieldRef() {
  return useRef<TextInput>(null);
}
