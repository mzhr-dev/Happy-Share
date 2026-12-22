import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { getPref, setPref } from "./store";

/**
 * Paynest's colours: exactly the website's tokens (src/app/globals.css).
 * paper = page, sheet = cards, ink = text, rule = hairlines.
 * credit (green) = actions and money coming back; debit (red) = money owed.
 */
const light = {
  dark: false,
  paper: "#f5f7f4",
  sheet: "#ffffff",
  ink: "#0f2412",
  inkSoft: "#22392a",
  rule: "#e2e8df",
  onAccent: "#ffffff",
  cover: "#0f2412",
  credit50: "#effbea",
  credit100: "#dcf5d0",
  credit200: "#c3ecb0",
  credit300: "#95d97a",
  credit600: "#14a800",
  credit700: "#108a00",
  credit800: "#0c6e00",
  credit900: "#0a5200",
  debit50: "#fdf1ef",
  debit100: "#fadcd8",
  debit200: "#f2b8b0",
  debit600: "#d93a2b",
  debit700: "#c22f22",
  debit800: "#9b241a",
  slate50: "#f6f8f5",
  slate100: "#eef2ec",
  slate200: "#e2e8df",
  slate300: "#cdd6c9",
  slate400: "#97a394",
  slate500: "#677364",
  slate600: "#515c4f",
  slate700: "#3a4439",
  slate800: "#252f25",
  slate900: "#142014",
  // Tailwind's own colours, used for avatars and notices (the same in both modes, as on the website).
  amber50: "#fffbeb",
  amber100: "#fef3c7",
  amber200: "#fde68a",
  amber700: "#b45309",
  amber800: "#92400e",
  amber900: "#78350f",
  sky50: "#f0f9ff",
  sky100: "#e0f2fe",
  sky200: "#bae6fd",
  sky700: "#0369a1",
  sky800: "#075985",
  violet100: "#ede9fe",
  violet800: "#5b21b6",
  lime100: "#ecfccb",
  lime800: "#3f6212",
  orange100: "#ffedd5",
  orange800: "#9a3412",
  teal100: "#ccfbf1",
  teal800: "#115e59",
  shadow: "#0f2412",
  // Chat: one calm green for your own messages, a soft grey for everyone else's.
  chatBg: "#ffffff",
  bubble: "#eff3ee",
  bubbleCard: "#ffffff",
  mine: "#108a00",
  mineInk: "#ffffff",
  tagMe: "rgba(245,158,11,0.2)",
  tagMeInk: "#92400e",
};
export type Palette = typeof light;

const dark: Palette = {
  ...light,
  dark: true,
  paper: "#0e1511",
  sheet: "#161f19",
  ink: "#e9f0e8",
  inkSoft: "#c8d3c7",
  rule: "#26332b",
  onAccent: "#06200a",
  cover: "#1d2b21",
  credit50: "#132a19",
  credit100: "#1b3b23",
  credit200: "#25502c",
  credit300: "#2f6b2a",
  credit600: "#4cc23a",
  credit700: "#5ccf48",
  credit800: "#7ddb6b",
  credit900: "#a3e894",
  debit50: "#2c1714",
  debit100: "#3d1d19",
  debit200: "#5e2c25",
  debit600: "#f0705f",
  debit700: "#f4806f",
  debit800: "#f7a497",
  slate50: "#131c16",
  slate100: "#1b251e",
  slate200: "#243029",
  slate300: "#344239",
  slate400: "#68776b",
  slate500: "#8d9a8f",
  slate600: "#a7b3a8",
  slate700: "#c2ccc2",
  slate800: "#dce3db",
  slate900: "#eef2ed",
  shadow: "#000000",
  chatBg: "#0e1511",
  bubble: "#1a241e",
  bubbleCard: "#243029",
  mine: "#1e6a2c",
  mineInk: "#f1f8ef",
  tagMe: "rgba(251,191,36,0.16)",
  tagMeInk: "#fcd34d",
};

/** The receipt and the letter are always white paper, even in dark mode. */
export const paperPalette = light;

export type ThemeChoice = "system" | "light" | "dark";
type Ctx = { t: Palette; choice: ThemeChoice; setChoice: (c: ThemeChoice) => void };
const ThemeCtx = createContext<Ctx>({ t: light, choice: "system", setChoice: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>("system");
  useEffect(() => {
    getPref("theme").then((v) => {
      if (v === "light" || v === "dark") setChoiceState(v);
    });
  }, []);
  const value = useMemo<Ctx>(() => {
    const isDark = choice === "system" ? system === "dark" : choice === "dark";
    return {
      t: isDark ? dark : light,
      choice,
      setChoice: (c) => {
        setChoiceState(c);
        setPref("theme", c === "system" ? null : c);
      },
    };
  }, [choice, system]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Palette {
  return useContext(ThemeCtx).t;
}
export function useThemeChoice() {
  const { choice, setChoice } = useContext(ThemeCtx);
  return { choice, setChoice };
}
