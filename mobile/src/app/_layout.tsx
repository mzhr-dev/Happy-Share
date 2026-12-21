import { Fraunces_500Medium_Italic, Fraunces_600SemiBold } from "@expo-google-fonts/fraunces";
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans";
import { SplineSansMono_400Regular, SplineSansMono_500Medium, SplineSansMono_600SemiBold, SplineSansMono_700Bold } from "@expo-google-fonts/spline-sans-mono";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Intro } from "@/components/intro";
import { ConfirmProvider } from "@/components/sheet";
import { AppLock } from "@/lib/lock";
import { PushKeeper } from "@/lib/push";
import { SessionProvider } from "@/lib/session";
import { ThemeProvider, useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const t = useTheme();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(t.paper).catch(() => {});
  }, [t.paper]);
  return (
    <>
      <StatusBar style={t.dark ? "light" : "dark"} />
      <ConfirmProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper }, animation: "slide_from_right", gestureEnabled: true, fullScreenGestureEnabled: true }}>
          <Stack.Screen name="index" options={{ animation: "fade" }} />
          <Stack.Screen name="home" options={{ animation: "fade" }} />
          {/* Swiping a message right replies to it, so only the edge swipe goes back here. */}
          <Stack.Screen name="groups/[id]/chat" options={{ fullScreenGestureEnabled: false }} />
        </Stack>
        <AppLock />
        <PushKeeper />
      </ConfirmProvider>
      <Intro />
    </>
  );
}

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    SplineSansMono_400Regular,
    SplineSansMono_500Medium,
    SplineSansMono_600SemiBold,
    SplineSansMono_700Bold,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
  });
  useEffect(() => {
    if (loaded || failed) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, failed]);
  if (!loaded && !failed) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SessionProvider>
            <Shell />
          </SessionProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
