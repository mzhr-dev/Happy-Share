import { useColorScheme } from "react-native";

/** Paynest's colours, the same as the website (paper = page, sheet = cards, ink = text). */
const light = {
  paper: "#f5f7f4",
  sheet: "#ffffff",
  ink: "#0f2412",
  soft: "#677364",
  faint: "#97a394",
  rule: "#e2e8df",
  chip: "#eef2ec",
  green: "#108a00",
  greenText: "#0c6e00",
  greenTint: "#effbea",
  red: "#c22f22",
  redTint: "#fdf1ef",
  onGreen: "#ffffff",
};
const dark: typeof light = {
  paper: "#0e1511",
  sheet: "#161f19",
  ink: "#e9f0e8",
  soft: "#97a394",
  faint: "#677364",
  rule: "#26332b",
  chip: "#1d2a21",
  green: "#14a800",
  greenText: "#95d97a",
  greenTint: "#183a16",
  red: "#ef6b5e",
  redTint: "#3a1a17",
  onGreen: "#06200a",
};
export type Palette = typeof light;

export function useTheme(): Palette {
  return useColorScheme() === "dark" ? dark : light;
}
