import { Text, type TextProps, type TextStyle } from "react-native";
import { useTheme } from "@/lib/theme";

/**
 * Text in the website's fonts: Instrument Sans for everything, Spline Sans Mono
 * on the receipt, Fraunces for the letter's greeting.
 * Android can't make a custom font bold by itself, so each weight is its own font file.
 */
const SANS = { "400": "InstrumentSans_400Regular", "500": "InstrumentSans_500Medium", "600": "InstrumentSans_600SemiBold", "700": "InstrumentSans_700Bold" };
const MONO = { "400": "SplineSansMono_400Regular", "500": "SplineSansMono_500Medium", "600": "SplineSansMono_600SemiBold", "700": "SplineSansMono_700Bold" };

export type Weight = "400" | "500" | "600" | "700";

export function fontFor(weight: Weight = "400", kind: "sans" | "mono" = "sans") {
  return (kind === "mono" ? MONO : SANS)[weight];
}

export function T({
  size = 16,
  weight = "400",
  color,
  mono,
  serif,
  num,
  center,
  lh,
  ls,
  style,
  ...rest
}: TextProps & {
  size?: number;
  weight?: Weight;
  color?: string;
  mono?: boolean;
  serif?: boolean; // Fraunces italic (the letter)
  num?: boolean; // tabular numbers, tight like the website's .amount
  center?: boolean;
  lh?: number; // line height multiplier
  ls?: number; // letter spacing in em
  style?: TextStyle | TextStyle[];
}) {
  const t = useTheme();
  const family = serif ? "Fraunces_500Medium_Italic" : fontFor(weight, mono ? "mono" : "sans");
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: family,
          fontSize: size,
          color: color ?? t.ink,
          lineHeight: Math.round(size * (lh ?? (size >= 24 ? 1.2 : 1.4))),
          letterSpacing: ls !== undefined ? ls * size : size >= 17 ? -0.02 * size : 0,
          ...(num ? { fontVariant: ["tabular-nums", "lining-nums"], letterSpacing: (ls ?? -0.035) * size } : null),
          ...(center ? { textAlign: "center" } : null),
        },
        style as TextStyle,
      ]}
    />
  );
}
