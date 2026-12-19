import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Field, Label } from "@/components/form";
import { BackButton, Button, FormError, Logo, T } from "@/components/ui";
import { useAuthFlows, type Step } from "@/lib/auth-flows";
import { success, tap } from "@/lib/haptics";
import { useTheme } from "@/lib/theme";

type Mode = "sign-in" | "sign-up" | "reset";
type Stage = "form" | "code";

/** Signing in and creating an account, all inside the app. */
export default function Auth() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const flows = useAuthFlows();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === "sign-up" ? "sign-up" : "sign-in");
  const [stage, setStage] = useState<Stage>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"form" | "google" | "code" | "resend" | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const switchMode = (next: Mode) => {
    tap();
    setMode(next);
    setStage("form");
    setError("");
    setNote("");
    setCode("");
  };

  const handle = (step: Step) => {
    if (!step.ok) {
      setError(step.error);
      return;
    }
    if (step.next === "done") {
      success();
      router.replace("/home");
      return;
    }
    setStage("code");
    setCode("");
    setError("");
  };

  const run = async (what: NonNullable<typeof busy>, fn: () => Promise<Step>) => {
    setBusy(what);
    setError("");
    setNote("");
    try {
      handle(await fn());
    } finally {
      setBusy(null);
    }
  };

  const submitForm = () => {
    if (!email.trim()) return setError("Enter your email.");
    if (mode === "reset") return run("form", () => flows.startReset(email));
    if (mode === "sign-up" && !name.trim()) return setError("Enter your name.");
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    return run("form", () => (mode === "sign-up" ? flows.signUp(name, email, password) : flows.signIn(email, password)));
  };

  const submitCode = (value = code) => {
    if (value.trim().length < 6) return setError("Enter the 6-digit code from the email.");
    if (mode === "reset") {
      if (password.length < 8) return setError("Your new password needs at least 8 characters.");
      return run("code", () => flows.finishReset(value, password));
    }
    return run("code", () => flows.verify(value));
  };

  const titles: Record<Mode, [string, string]> = {
    "sign-in": ["Welcome back", "Log in to see your groups and what's owed."],
    "sign-up": ["Create your account", "Free to use. Your friends don't need the app."],
    reset: ["Reset your password", "We'll email you a code to set a new one."],
  };
  const [title, subtitle] = stage === "code" ? ["Check your email", `We sent a 6-digit code to ${email.trim()}.`] : titles[mode];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.sheet }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginLeft: -6 }}>
          {stage === "code" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => switchMode(mode)}
              style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate100 : "transparent" })}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path d="M15 18l-6-6 6-6" stroke={t.ink} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
          ) : (
            <BackButton fallback="/" />
          )}
          <Logo size={17} />
          <View style={{ width: 40 }} />
        </View>

        <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", marginTop: 36 }}>
          <T size={32} weight="600" ls={-0.03} lh={1.1}>
            {title}
          </T>
          <T size={16} color={t.slate600} lh={1.5} style={{ marginTop: 10 }}>
            {subtitle}
          </T>

          {stage === "form" ? (
            <View style={{ marginTop: 32 }}>
              {mode !== "reset" && flows.googleReady ? (
                <>
                  <GoogleButton busy={busy === "google"} disabled={!!busy} onPress={() => run("google", flows.google)} />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 24 }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: t.rule }} />
                    <T size={13} color={t.slate400}>
                      or with email
                    </T>
                    <View style={{ flex: 1, height: 1, backgroundColor: t.rule }} />
                  </View>
                </>
              ) : null}

              <View style={{ gap: 18 }}>
                {mode === "sign-up" ? (
                  <View>
                    <Label>Your name</Label>
                    <Field value={name} onChangeText={setName} placeholder="e.g. Sara Khan" autoComplete="given-name" textContentType="givenName" autoCapitalize="words" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} />
                  </View>
                ) : null}
                <View>
                  <Label>Email</Label>
                  <Field
                    ref={emailRef}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType={mode === "reset" ? "send" : "next"}
                    onSubmitEditing={() => (mode === "reset" ? submitForm() : passwordRef.current?.focus())}
                  />
                </View>
                {mode !== "reset" ? (
                  <View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                      <Label>Password</Label>
                      {mode === "sign-in" ? (
                        <Pressable hitSlop={8} onPress={() => switchMode("reset")}>
                          <T size={14} weight="600" color={t.credit700}>
                            Forgot password?
                          </T>
                        </Pressable>
                      ) : null}
                    </View>
                    <PasswordField ref={passwordRef} value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword(!showPassword)} isNew={mode === "sign-up"} onSubmit={submitForm} />
                    {mode === "sign-up" ? (
                      <T size={13} color={t.slate500} style={{ marginTop: 6 }}>
                        At least 8 characters.
                      </T>
                    ) : null}
                  </View>
                ) : null}
              </View>

              <FormError error={error} style={{ marginTop: 16 }} />
              <Button
                label={mode === "sign-in" ? "Log in" : mode === "sign-up" ? "Create account" : "Email me a code"}
                size="lg"
                busy={busy === "form"}
                disabled={!!busy}
                onPress={submitForm}
                style={{ marginTop: 24 }}
              />

              <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 24, flexWrap: "wrap" }}>
                <T size={15} color={t.slate600}>
                  {mode === "sign-up" ? "Already have an account?" : mode === "sign-in" ? "New to Paynest?" : "Remembered it?"}
                </T>
                <Pressable hitSlop={8} onPress={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}>
                  <T size={15} weight="600" color={t.credit700}>
                    {mode === "sign-in" ? "Create an account" : "Log in"}
                  </T>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={{ marginTop: 32 }}>
              <Label>Code</Label>
              <Field
                value={code}
                onChangeText={(v) => {
                  const digits = v.replace(/\D/g, "").slice(0, 6);
                  setCode(digits);
                  if (digits.length === 6 && mode !== "reset") submitCode(digits);
                }}
                placeholder="000000"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                autoFocus
                big
                style={{ textAlign: "center", letterSpacing: 10 }}
              />
              {mode === "reset" ? (
                <View style={{ marginTop: 18 }}>
                  <Label>New password</Label>
                  <PasswordField value={password} onChange={setPassword} show={showPassword} onToggle={() => setShowPassword(!showPassword)} isNew onSubmit={() => submitCode()} />
                </View>
              ) : null}
              <FormError error={error} style={{ marginTop: 16 }} />
              {note ? (
                <T size={14} color={t.credit800} style={{ marginTop: 12 }}>
                  {note}
                </T>
              ) : null}
              <Button label={mode === "reset" ? "Save new password" : "Continue"} size="lg" busy={busy === "code"} disabled={!!busy} onPress={() => submitCode()} style={{ marginTop: 24 }} />
              <Pressable
                hitSlop={8}
                disabled={!!busy}
                onPress={async () => {
                  setBusy("resend");
                  setError("");
                  const step = mode === "reset" ? await flows.startReset(email) : await flows.resend();
                  setBusy(null);
                  if (step.ok) setNote("A new code is on its way.");
                  else setError(step.error);
                }}
                style={{ alignSelf: "center", marginTop: 20, padding: 4 }}
              >
                <T size={15} weight="600" color={t.credit700}>
                  {busy === "resend" ? "Sending…" : "Send a new code"}
                </T>
              </Pressable>
              <T size={13} color={t.slate500} center style={{ marginTop: 8 }}>
                Can't find it? Check your spam folder.
              </T>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PasswordField({ value, onChange, show, onToggle, isNew, onSubmit, ref }: { value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; isNew?: boolean; onSubmit: () => void; ref?: React.Ref<TextInputInstance> }) {
  const t = useTheme();
  return (
    <View>
      <Field
        ref={ref}
        value={value}
        onChangeText={onChange}
        placeholder={isNew ? "Choose a password" : "Your password"}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={isNew ? "new-password" : "current-password"}
        textContentType={isNew ? "newPassword" : "password"}
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        style={{ paddingRight: 72 }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={show ? "Hide password" : "Show password"}
        onPress={onToggle}
        hitSlop={6}
        style={({ pressed }) => ({ position: "absolute", right: 6, top: 6, bottom: 6, paddingHorizontal: 12, borderRadius: 10, justifyContent: "center", backgroundColor: pressed ? t.slate100 : "transparent" })}
      >
        <T size={14} weight="600" color={t.slate600}>
          {show ? "Hide" : "Show"}
        </T>
      </Pressable>
    </View>
  );
}

/** Google's own button style: white, a thin border and the four-colour G. */
function GoogleButton({ onPress, busy, disabled }: { onPress: () => void; busy: boolean; disabled: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 56,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: t.dark ? t.slate300 : "#dadce0",
        backgroundColor: pressed ? (t.dark ? t.slate100 : "#f5f6f5") : t.dark ? t.sheet : "#ffffff",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        opacity: disabled && !busy ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Svg width={20} height={20} viewBox="0 0 48 48">
        <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <Path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </Svg>
      <T size={17} weight="600" color={t.ink}>
        {busy ? "Opening Google…" : "Continue with Google"}
      </T>
    </Pressable>
  );
}
