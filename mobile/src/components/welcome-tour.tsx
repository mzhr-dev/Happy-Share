import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatMoney } from "@shared/money";
import { START_STEPS, TOUR, tourAmounts } from "@shared/tour";
import { tap } from "@/lib/haptics";
import { phoneCurrency } from "@/lib/locale";
import { useTheme } from "@/lib/theme";
import type { StartInfo } from "@/lib/api";
import { T } from "./text";
import { Avatar, Button, Card, HAIR, Icon } from "./ui";

/**
 * The first-time welcome tour: four screens you swipe through, all about one bill
 * (groceries for three), from making a group to settling up. Same words as the website.
 */
export function WelcomeTour({ open, onClose, onSample }: { open: boolean; onClose: () => void; onSample: () => Promise<void> }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const last = step === TOUR.length - 1;
  const currency = phoneCurrency();
  const money = tourAmounts(currency);
  const fmt = (n: number) => formatMoney(n, currency);

  useEffect(() => {
    if (open) {
      setStep(0);
      pager.current?.scrollTo({ x: 0, animated: false });
    }
  }, [open]);

  const go = (i: number) => {
    tap();
    setStep(i);
    pager.current?.scrollTo({ x: i * width, animated: true });
  };

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.sheet, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 14 }}>
          <View style={{ flex: 1, flexDirection: "row", gap: 6 }}>
            {TOUR.map((s, i) => (
              <View key={s.key} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? t.credit600 : t.slate200 }} />
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={{ paddingHorizontal: 4, paddingVertical: 4 }}>
            <T size={15} weight="600" color={t.slate500}>
              {last ? "Close" : "Skip"}
            </T>
          </Pressable>
        </View>

        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onMomentumScrollEnd={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            if (i !== step) {
              tap();
              setStep(i);
            }
          }}
        >
          {TOUR.map((s, i) => (
            <ScrollView key={s.key} style={{ width }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}>
              <View style={{ height: 260, borderRadius: 28, backgroundColor: t.paper, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
                <View style={{ width: "100%", maxWidth: 290 }}>
                  <Picture step={s.key} fmt={fmt} total={money.total} share={money.share} />
                </View>
              </View>
              <T size={14} color={t.slate500} style={{ marginTop: 28 }}>
                Step {i + 1} of {TOUR.length}
              </T>
              <T size={26} weight="600" lh={1.2} ls={-0.02} style={{ marginTop: 4 }}>
                {s.title}
              </T>
              <T size={16} color={t.slate600} lh={1.55} style={{ marginTop: 10 }}>
                {s.body}
              </T>
            </ScrollView>
          ))}
        </ScrollView>

        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 10, width: "100%", maxWidth: 560, alignSelf: "center" }}>
          {last ? (
            <>
              <Button
                label="Make my first group"
                size="lg"
                onPress={() => {
                  onClose();
                  router.push("/groups/new");
                }}
              />
              <Button
                label="Look around with sample groups"
                busyLabel="Adding sample groups…"
                kind="secondary"
                size="lg"
                busy={busy}
                onPress={async () => {
                  setBusy(true);
                  await onSample();
                  setBusy(false);
                  onClose();
                }}
              />
              <Pressable accessibilityRole="button" onPress={() => go(step - 1)} style={{ alignItems: "center", paddingVertical: 8 }}>
                <T size={14} weight="600" color={t.slate500}>
                  Back
                </T>
              </Pressable>
            </>
          ) : (
            <View style={{ flexDirection: "row", gap: 10 }}>
              {step > 0 && <Button label="Back" kind="secondary" size="lg" style={{ flex: 1 }} onPress={() => go(step - 1)} />}
              <Button label="Next" size="lg" style={{ flex: 2 }} onPress={() => go(step + 1)} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** One small picture per step, all about the same bill. */
function Picture({ step, fmt, total, share }: { step: (typeof TOUR)[number]["key"]; fmt: (n: number) => string; total: number; share: number }) {
  const t = useTheme();
  const card = { borderRadius: 18, borderWidth: HAIR, borderColor: t.rule, backgroundColor: t.sheet, padding: 14, elevation: 2, shadowColor: t.shadow, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } } as const;
  const row = { flexDirection: "row", alignItems: "center", gap: 10 } as const;
  if (step === "group")
    return (
      <View style={{ gap: 10 }}>
        <View style={[card, row, { gap: 12 }]}>
          <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: t.credit50, alignItems: "center", justifyContent: "center" }}>
            <T size={22}>🏠</T>
          </View>
          <View style={{ flex: 1 }}>
            <T size={16} weight="600">
              Flat 4B
            </T>
            <T size={12} color={t.slate500}>
              3 people
            </T>
          </View>
        </View>
        <View style={[row, { gap: 8, paddingLeft: 4 }]}>
          {["You", "Maya", "Leo"].map((n) => (
            <View key={n} style={[row, { gap: 6, borderRadius: 999, borderWidth: HAIR, borderColor: t.rule, backgroundColor: t.sheet, paddingVertical: 4, paddingLeft: 4, paddingRight: 10 }]}>
              <Avatar name={n} id={n} size="sm" />
              <T size={12} weight="600">
                {n}
              </T>
            </View>
          ))}
        </View>
      </View>
    );
  if (step === "expense")
    return (
      <View style={card}>
        <View style={[row, { gap: 12 }]}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.slate100, alignItems: "center", justifyContent: "center" }}>
            <T size={20}>🛒</T>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={16} weight="600">
              Groceries
            </T>
            <T size={12} color={t.slate500} numberOfLines={1}>
              You paid · 3 ways
            </T>
          </View>
          <T size={16} weight="600" num>
            {fmt(total)}
          </T>
        </View>
        <View style={{ marginTop: 12, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 10, gap: 4 }}>
          {["You", "Maya", "Leo"].map((n) => (
            <View key={n} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <T size={13} color={t.slate600}>
                {n}
              </T>
              <T size={13} color={t.slate600} num>
                {fmt(share)}
              </T>
            </View>
          ))}
        </View>
      </View>
    );
  if (step === "balance")
    return (
      <View style={[card, { gap: 10 }]}>
        {["Maya", "Leo"].map((n) => (
          <View key={n} style={row}>
            <Avatar name={n} id={n} size="sm" />
            <T size={14} style={{ flex: 1 }}>
              {n} owes you
            </T>
            <T size={14} weight="600" color={t.credit700} num>
              {fmt(share)}
            </T>
          </View>
        ))}
        <View style={{ flexDirection: "row", justifyContent: "space-between", borderRadius: 12, backgroundColor: t.credit50, paddingHorizontal: 12, paddingVertical: 8 }}>
          <T size={14} weight="600" color={t.credit800}>
            You get back
          </T>
          <T size={14} weight="600" color={t.credit800} num>
            {fmt(share * 2)}
          </T>
        </View>
      </View>
    );
  return (
    <View style={{ gap: 10 }}>
      <View style={[card, row, { gap: 12 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.credit700, alignItems: "center", justifyContent: "center" }}>
          <Icon name="check" size={20} color={t.onAccent} stroke={2.6} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={16} weight="600">
            Maya paid you
          </T>
          <T size={12} color={t.slate500}>
            Recorded just now
          </T>
        </View>
        <T size={16} weight="600" num>
          {fmt(share)}
        </T>
      </View>
      <View style={[row, { borderRadius: 18, borderWidth: HAIR, borderColor: t.rule, backgroundColor: t.sheet, paddingHorizontal: 14, paddingVertical: 10 }]}>
        <Avatar name="Maya" id="Maya" size="sm" />
        <T size={14} style={{ flex: 1 }}>
          Maya
        </T>
        <T size={14} weight="600" color={t.slate500}>
          Settled
        </T>
      </View>
    </View>
  );
}

/** "Getting started": four real steps that tick themselves off, each opening the screen where it happens. */
export function GettingStarted({ start, onHide }: { start: StartInfo; onHide: () => void }) {
  const t = useTheme();
  const steps = start.steps ?? [];
  const done = steps.filter((s) => s.done).length;
  const nextKey = steps.find((s) => !s.done)?.key;
  const g = start.groupId;
  const href = (k: string) => (k === "group" || !g ? "/groups/new" : k === "people" ? `/groups/${g}/settings` : k === "expense" ? `/groups/${g}/expense` : `/groups/${g}/settle`);
  return (
    <Card style={{ marginTop: 28, padding: 0, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12 }}>
        <View>
          <T size={17} weight="600">
            Getting started
          </T>
          <T size={14} color={t.slate500} style={{ marginTop: 2 }}>
            {done} of {steps.length} done
          </T>
        </View>
        <Pressable accessibilityRole="button" onPress={onHide} hitSlop={10} style={{ paddingHorizontal: 4, paddingVertical: 2 }}>
          <T size={14} weight="600" color={t.slate500}>
            Hide
          </T>
        </Pressable>
      </View>
      <View style={{ marginHorizontal: 18, height: 6, borderRadius: 3, backgroundColor: t.slate100, overflow: "hidden" }}>
        <View style={{ width: `${(done / Math.max(steps.length, 1)) * 100}%`, height: "100%", borderRadius: 3, backgroundColor: t.credit600 }} />
      </View>
      <View style={{ marginTop: 10, paddingBottom: 8 }}>
        {steps.map((s, i) => {
          const words = START_STEPS[s.key];
          const isNext = s.key === nextKey;
          return (
            <Pressable
              key={s.key}
              disabled={s.done}
              accessibilityRole="button"
              onPress={() => router.push(href(s.key) as never)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: pressed ? t.slate100 : isNext ? t.credit50 : "transparent" })}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: s.done ? t.credit700 : "transparent",
                  borderWidth: s.done ? 0 : isNext ? 2 : 1,
                  borderColor: isNext ? t.credit600 : t.slate300,
                }}
              >
                {s.done ? (
                  <Icon name="check" size={14} color={t.onAccent} stroke={3} />
                ) : (
                  <T size={13} weight="600" color={isNext ? t.credit800 : t.slate400}>
                    {i + 1}
                  </T>
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T size={15} weight="600" color={s.done ? t.slate400 : t.ink} style={s.done ? { textDecorationLine: "line-through" } : undefined}>
                  {words.title}
                </T>
                {!s.done && (
                  <T size={13} color={t.slate500}>
                    {words.hint}
                  </T>
                )}
              </View>
              {!s.done && <Icon name="forward" size={18} color={isNext ? t.credit700 : t.slate300} />}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
