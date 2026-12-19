import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";
import { T } from "./text";
import { Button, FormError } from "./ui";

const native = Platform.OS !== "web";

/** A panel that slides up from the bottom, like the website's dialog.sheet. */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(open);
  const y = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (open) {
      setShown(true);
      Animated.timing(y, { toValue: 0, duration: 280, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: native }).start();
    } else if (shown) {
      Animated.timing(y, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => setShown(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const h = Dimensions.get("window").height;
  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(10,20,12,0.45)", opacity: y.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={{
            maxHeight: h * 0.9,
            width: "100%",
            maxWidth: 520,
            alignSelf: "center",
            backgroundColor: t.sheet,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            shadowColor: "#000",
            shadowOpacity: 0.18,
            shadowRadius: 40,
            shadowOffset: { width: 0, height: -10 },
            elevation: 24,
            transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }],
          }}
        >
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={{ padding: 20, paddingBottom: Math.max(20, insets.bottom + 12) }}>
            <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: t.slate300, marginBottom: 16 }} />
            {title ? (
              <T size={17} weight="600" style={{ marginBottom: 12 }}>
                {title}
              </T>
            ) : null}
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type ConfirmOpts = { message: string; confirmLabel: string; tone?: "danger" | "normal"; run: () => Promise<{ ok: boolean; error?: string } | void> };
const ConfirmCtx = createContext<(o: ConfirmOpts) => void>(() => {});

/** "Are you sure?" in a bottom sheet (the website's ConfirmButton). */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ask = useCallback((o: ConfirmOpts) => {
    setOpts(o);
    setError("");
    setBusy(false);
    setOpen(true);
  }, []);
  const t = useTheme();
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Sheet open={open} onClose={() => !busy && setOpen(false)}>
        <T size={17} weight="500" lh={1.35}>
          {opts?.message}
        </T>
        <FormError error={error} style={{ marginTop: 12 }} />
        <View style={{ marginTop: 20, flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button label="Cancel" kind="secondary" onPress={() => setOpen(false)} disabled={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={opts?.confirmLabel ?? "Confirm"}
              busyLabel="Working…"
              kind={opts?.tone === "normal" ? "primary" : "dangerSolid"}
              busy={busy}
              onPress={async () => {
                if (!opts) return;
                tap(true);
                setBusy(true);
                const r = await opts.run();
                setBusy(false);
                if (r && !r.ok) setError(r.error ?? "Something went wrong.");
                else setOpen(false);
              }}
            />
          </View>
        </View>
        <View style={{ height: 0, backgroundColor: t.sheet }} />
      </Sheet>
    </ConfirmCtx.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmCtx);
}
