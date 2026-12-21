import Svg, { Circle, Path, Rect } from "react-native-svg";

/** The website's line icons (24×24, round caps), drawn natively. */
type Shape = string | { c: [number, number, number]; fill?: boolean } | { r: [number, number, number, number, number] };
const ICONS = {
  back: ["M15 18l-6-6 6-6"],
  forward: ["M9 18l6-6-6-6"],
  chevronDown: ["M6 9l6 6 6-6"],
  plus: ["M12 5v14M5 12h14"],
  close: ["M6 6l12 12M18 6L6 18"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  more: [{ c: [5, 12, 1.8], fill: true }, { c: [12, 12, 1.8], fill: true }, { c: [19, 12, 1.8], fill: true }],
  bell: ["M6 8a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 13 6 8z", "M10 18.5a2 2 0 004 0"],
  share: ["M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"],
  download: ["M12 4v11M7 10l5 5 5-5M5 20h14"],
  edit: ["M4 20h4L19 9l-4-4L4 16zM14 6l4 4"],
  trash: ["M4 7h16M10 11v6M14 11v6", "M6 7l1 13h10l1-13M9 7V4h6v3"],
  copy: [{ r: [9, 9, 11, 11, 2] }, "M5 15V6a2 2 0 0 1 2-2h8"],
  mail: [{ r: [3, 5, 18, 14, 2] }, "M3 7l9 6 9-6"],
  person: [{ c: [12, 8, 4] }, "M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"],
  key: [{ c: [8, 15, 4] }, "M11 12l9-9M17 6l3 3M15 8l2 2"],
  shield: ["M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"],
  sun: [{ c: [12, 12, 4] }, "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
  finger: ["M7 11a5 5 0 0110 0v2", "M12 11v4a6 6 0 01-1 3.5", "M4 13v-2a8 8 0 0116 0v3", "M9 21c1-1.5 1.5-3 1.5-5"],
  spark: ["M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"],
  receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6M9 12h6"],
  swap: ["M3 7h13l-3-3M21 17H8l3 3"],
  clock: [{ c: [12, 12, 9] }, "M12 7v5l3 2"],
  checkCircle: [{ c: [12, 12, 9] }, "M8 12.5l2.5 2.5L16 9.5"],
  addPerson: [{ c: [9, 8, 3.5] }, "M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5M17 8v6M14 11h6"],
  people: [{ c: [9, 8, 3.5] }, "M2.5 20c1-3.5 3.6-5.5 6.5-5.5s5.5 2 6.5 5.5", "M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.2 2.6 3.5 5.5"],
  settings: [{ c: [12, 12, 3] }, "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  repeat: ["M17 2l4 4-4 4", "M3 11V9a3 3 0 0 1 3-3h15", "M7 22l-4-4 4-4", "M21 13v2a3 3 0 0 1-3 3H3"],
  chart: ["M4 20V10M10 20V4M16 20v-7M22 20H2"],
  history: ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5", "M12 7v5l3 2"],
  link: ["M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7", "M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"],
  refresh: ["M21 12a9 9 0 1 1-2.6-6.4L21 8", "M21 3v5h-5"],
  logout: ["M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 17l-5-5 5-5M5 12h11"],
  lock: [{ r: [5, 11, 14, 10, 2] }, "M8 11V7a4 4 0 0 1 8 0v4"],
  arrowUp: ["M12 19V5M5 12l7-7 7 7"],
  chat: ["M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"],
  reply: ["M9 14L4 9l5-5", "M4 9h10a6 6 0 0 1 6 6v4"],
  send: ["M5 12h14M13 6l6 6-6 6"],
  quote: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6M9 12h4"],
  arrowDown: ["M12 5v14M19 12l-7 7-7-7"],
  calendar: [{ r: [3, 5, 18, 16, 2] }, "M16 3v4M8 3v4M3 10h18"],
} satisfies Record<string, Shape[]>;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color, stroke = 2 }: { name: IconName; size?: number; color: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] as Shape[]).map((s, i) =>
        typeof s === "string" ? (
          <Path key={i} d={s} />
        ) : "c" in s ? (
          <Circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} fill={s.fill ? color : "none"} stroke={s.fill ? "none" : color} />
        ) : (
          <Rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={s.r[4]} />
        ),
      )}
    </Svg>
  );
}
