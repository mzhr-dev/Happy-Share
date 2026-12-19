import { forwardRef } from "react";
import { View, type HostInstance } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { paperPalette as p } from "@/lib/theme";
import { T } from "./text";

/** What the shared picture looks like: the card on pale paper with a small "paynest" mark, drawn off screen. */
export const ShareFrame = forwardRef<HostInstance, { children: React.ReactNode; width?: number }>(function ShareFrame({ children, width = 400 }, ref) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: -10000, top: 0 }}>
      <View ref={ref} collapsable={false} style={{ width, backgroundColor: p.paper, padding: 28 }}>
        {children}
        <View style={{ marginTop: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Svg width={18} height={18} viewBox="0 0 64 64">
            <Rect width={64} height={64} rx={15} fill="#108a00" />
            <G transform="translate(0 -4)">
              <Path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke="#fff" strokeWidth={6.5} strokeLinecap="round" />
              <Circle cx={32} cy={32.5} r={8.5} fill="#fff" />
            </G>
          </Svg>
          <T size={13} weight="600" color={p.slate500}>
            paynest
          </T>
        </View>
      </View>
    </View>
  );
});
