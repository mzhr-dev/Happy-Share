import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, G, Path, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import { dateFormat } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { balanceWords, statementDate, type Statement } from "@shared/statement";
import { paperPalette as p } from "@/lib/theme";
import { Icon } from "./icons";
import { T } from "./text";

export type ReceiptData = {
  groupName: string;
  number: string;
  icon: string;
  description: string;
  category: string;
  date: string;
  amount: number;
  currency: string;
  payers: { name: string; amount: number }[];
  shares: { name: string; amount: number; isMe?: boolean }[];
  splitLabel: string;
  footnote?: string;
};

const ZZ = 14; // size of the torn teeth

/** The zig-zag torn edge of thermal paper. */
function Teeth({ width, flip }: { width: number; flip?: boolean }) {
  if (!width) return <View style={{ height: ZZ / 2 }} />;
  const n = Math.ceil(width / ZZ);
  const pts: string[] = [];
  const h = ZZ / 2;
  for (let i = 0; i <= n; i++) {
    pts.push(`${i * ZZ},${flip ? 0 : h}`);
    pts.push(`${i * ZZ + ZZ / 2},${flip ? h : 0}`);
  }
  pts.push(`${n * ZZ + ZZ},${flip ? 0 : h}`);
  const poly = flip ? `0,0 ${pts.join(" ")} ${width + ZZ},0` : `0,${h} ${pts.join(" ")} ${width + ZZ},${h}`;
  return (
    <Svg width={width} height={h} style={{ marginTop: flip ? -0.5 : 0, marginBottom: flip ? 0 : -0.5 }}>
      <Polygon points={poly} fill="#fff" />
    </Svg>
  );
}

/** "Name ........ $45": a dotted leader between a label and its amount. */
function Line({ left, right, bold }: { left: string; right: string; bold?: boolean }) {
  const w = bold ? "600" : "400";
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
      <T mono size={14} weight={w} color={p.ink} numberOfLines={1} style={{ flexShrink: 1 }} lh={1.6}>
        {left}
      </T>
      <View style={{ flex: 1, minWidth: 12, borderBottomWidth: 1.5, borderStyle: "dotted", borderColor: p.slate300, marginBottom: 7 }} />
      <T mono size={14} weight={w} color={p.ink} lh={1.6} style={{ fontVariant: ["tabular-nums"] }}>
        {right}
      </T>
    </View>
  );
}

function Rule() {
  return <View style={{ borderTopWidth: 1.5, borderStyle: "dashed", borderColor: p.slate300, marginVertical: 14 }} />;
}

const withWeekday = dateFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const plainDay = dateFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayFmt = (iso: string, weekday = true) => (weekday ? withWeekday : plainDay)(iso);

/** An empty sheet of the same torn paper (used while a receipt loads). */
export function PaperSheet({ children, px = 24 }: { children: React.ReactNode; px?: number }) {
  const [w, setW] = useState(0);
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))}>
      <Teeth width={w} />
      <View style={{ backgroundColor: "#fff", paddingHorizontal: px, paddingTop: 18, paddingBottom: 20 }}>{children}</View>
      <Teeth width={w} flip />
    </View>
  );
}

export { Rule as PaperRule };

/** One expense as a white paper receipt (always light, even in dark mode). */
export function Receipt({ r }: { r: ReceiptData }) {
  const [w, setW] = useState(0);
  const m = (n: number) => formatMoney(n, r.currency);
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))}
      style={{ shadowColor: p.shadow, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 14 }, elevation: 3 }}
    >
      <Teeth width={w} flip={false} />
      <View style={{ backgroundColor: "#fff", paddingHorizontal: 24, paddingTop: 18, paddingBottom: 20 }}>
        <View style={{ alignItems: "center" }}>
          <T mono size={13} color={p.slate500}>
            {r.groupName}
          </T>
          <T mono size={12} color={p.slate400} center>
            {dayFmt(r.date)}, no. {r.number}
          </T>
        </View>
        <View style={{ alignItems: "center", marginTop: 20 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: p.credit50, alignItems: "center", justifyContent: "center" }}>
            <T size={30} lh={1.2}>
              {r.icon}
            </T>
          </View>
          <T size={20} weight="600" color={p.ink} center style={{ marginTop: 12 }}>
            {r.description}
          </T>
          <T mono size={13} color={p.slate500}>
            {r.category}
          </T>
        </View>
        <Rule />
        <T mono size={12} color={p.slate500}>
          Paid by
        </T>
        {r.payers.length === 0 ? <Line left="The old group fund" right={m(r.amount)} /> : r.payers.map((x, i) => <Line key={i} left={x.name} right={m(x.amount)} />)}
        <T mono size={12} color={p.slate500} style={{ marginTop: 12 }}>
          {r.splitLabel}
        </T>
        {r.shares.map((s, i) => (
          <Line key={i} left={s.name} right={m(s.amount)} bold={s.isMe} />
        ))}
        <Rule />
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <T mono size={15} weight="500" color={p.ink}>
            Total
          </T>
          <T size={28} weight="600" color={p.ink} num>
            {m(r.amount)}
          </T>
        </View>
        <Rule />
        <View style={{ alignItems: "center" }}>
          {r.footnote ? (
            <T mono size={12} color={p.slate500} center>
              {r.footnote}
            </T>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <Icon name="check" size={14} color={p.credit800} stroke={2.6} />
            <T mono size={12} color={p.credit800}>
              Kept in Paynest
            </T>
          </View>
        </View>
      </View>
      <Teeth width={w} flip />
    </View>
  );
}

/** The receipt slides out of a printer slot the first time it appears. */
export function PrintedReceipt({ r, children }: { r?: ReceiptData; children?: React.ReactNode }) {
  const y = useRef(new Animated.Value(0)).current;
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!h) return;
    Animated.timing(y, { toValue: 1, duration: 1100, delay: 150, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: Platform.OS !== "web" }).start();
  }, [h, y]);
  return (
    <View>
      <View style={{ height: 12, borderRadius: 999, backgroundColor: p.ink, zIndex: 2 }} />
      <View style={{ marginTop: -6, overflow: "hidden", paddingHorizontal: 10, paddingBottom: 28 }}>
        <Animated.View
          onLayout={(e) => setH(e.nativeEvent.layout.height)}
          style={{ transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-(h || 800), 0] }) }] }}
        >
          {r ? <Receipt r={r} /> : children}
        </Animated.View>
      </View>
    </View>
  );
}

export function receiptText(r: ReceiptData) {
  const m = (n: number) => formatMoney(n, r.currency);
  return [
    `🧾 *${r.description}*: ${m(r.amount)}`,
    `${r.groupName}, ${dayFmt(r.date, false)}`,
    "",
    r.payers.length ? `Paid by ${r.payers.map((x) => `${x.name} (${m(x.amount)})`).join(", ")}` : "Paid from the old group fund",
    `${r.splitLabel}:`,
    ...r.shares.map((s) => `• ${s.name}: ${m(s.amount)}`),
  ].join("\n");
}

// ---------- One person's statement ----------

/** One person's statement as a long paper receipt (always light, like the expense receipt). */
export function StatementPaper({ s }: { s: Statement }) {
  const [w, setW] = useState(0);
  const m = (n: number) => formatMoney(n, s.currency);
  const t = s.totals;
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))}
      style={{ shadowColor: p.shadow, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 14 }, elevation: 3 }}
    >
      <Teeth width={w} flip={false} />
      <View style={{ backgroundColor: "#fff", paddingHorizontal: 22, paddingTop: 18, paddingBottom: 20 }}>
        <View style={{ alignItems: "center" }}>
          <T mono size={13} color={p.slate500}>
            {s.groupName}
          </T>
          <T mono size={12} color={p.slate400}>
            Statement no. {s.number}
          </T>
          <T size={20} weight="600" color={p.ink} center style={{ marginTop: 18 }}>
            {s.memberName}
          </T>
          <T mono size={13} color={p.slate500}>
            {s.periodLabel}
          </T>
        </View>
        <Rule />
        {s.lines.length === 0 ? (
          <T mono size={13} color={p.slate500} center>
            Nothing in this period.
          </T>
        ) : (
          <View style={{ gap: 8 }}>
            {s.hidden > 0 && (
              <T mono size={12} color={p.slate400} center>
                {s.hidden} older lines not shown
              </T>
            )}
            {s.lines.map((l) => (
              <View key={`${l.kind}-${l.id}`}>
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                  <T mono size={12} color={p.slate500} lh={1.75} style={{ width: 50 }}>
                    {statementDate(l.date)}
                  </T>
                  <T mono size={14} color={p.ink} numberOfLines={1} lh={1.6} style={{ flexShrink: 1 }}>
                    {l.kind === "expense" ? l.description : l.kind === "sent" ? `Paid ${l.other}` : `Got from ${l.other}`}
                  </T>
                  <View style={{ flex: 1, minWidth: 10, borderBottomWidth: 1.5, borderStyle: "dotted", borderColor: p.slate300, marginBottom: 7 }} />
                  <T mono size={14} color={p.ink} lh={1.6} style={{ fontVariant: ["tabular-nums"] }}>
                    {m(l.kind === "expense" ? l.share : l.amount)}
                  </T>
                </View>
                <T mono size={11} color={p.slate500} style={{ paddingLeft: 58 }} numberOfLines={2}>
                  {l.kind === "expense"
                    ? `${l.share ? `share of ${m(l.total)}` : `not in the split of ${m(l.total)}`}${l.paid ? ` · paid ${m(l.paid)}` : ""}`
                    : (l.note ?? (l.kind === "sent" ? "payment sent" : "payment received"))}
                </T>
              </View>
            ))}
          </View>
        )}
        <Rule />
        <Line left="Share of expenses" right={m(t.share)} />
        <Line left="Paid for expenses" right={m(t.paid)} />
        <Line left="Payments sent" right={m(t.sent)} />
        <Line left="Payments received" right={m(t.got)} />
        {s.period !== "all" && <Line left="This period" right={balanceWords(t.net, s.currency)} />}
        <Rule />
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <T mono size={15} weight="500" color={p.ink}>
            Balance now
          </T>
          <T size={28} weight="600" color={s.balanceNow > 0 ? p.credit700 : s.balanceNow < 0 ? p.debit700 : p.ink} num>
            {m(Math.abs(s.balanceNow))}
          </T>
        </View>
        <T mono size={12} color={p.slate500} style={{ textAlign: "right" }}>
          {s.memberName} {s.balanceNow > 0 ? "gets this back" : s.balanceNow < 0 ? "owes this" : "is settled up"}
        </T>
        <Rule />
        <View style={{ alignItems: "center" }}>
          <T mono size={12} color={p.slate500}>
            Printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <Icon name="check" size={14} color={p.credit800} stroke={2.6} />
            <T mono size={12} color={p.credit800}>
              Kept in Paynest
            </T>
          </View>
        </View>
      </View>
      <Teeth width={w} flip />
    </View>
  );
}

// ---------- The reminder letter ----------

export type ReminderData = {
  to: string;
  from: string;
  balance: number;
  currency: string;
  date: Date;
  entries: { id: string; type: string; amount: number; note: string | null; date: string }[];
  more: number;
};

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

export function reminderWords(r: ReminderData) {
  const theyOwe = r.balance > 0;
  return {
    eyebrow: theyOwe ? "A friendly reminder" : "A note of thanks",
    greeting: `Dear ${first(r.to)},`,
    body: theyOwe
      ? "I hope you're keeping well. Just a gentle note about what's still open between us, whenever it's convenient for you."
      : "Thank you for helping me out. Here's what I still owe you, so we both have the same record. I'll pay you back soon.",
    amountLabel: theyOwe ? "Still to settle" : "I still owe you",
    closing: theyOwe ? "No rush at all, and thank you." : "Thanks again for your kindness.",
    signOff: theyOwe ? "Warm wishes," : "With thanks,",
  };
}

export function reminderText(r: ReminderData) {
  const w = reminderWords(r);
  return `${w.greeting}\n\n${w.body}\n\n${w.amountLabel}: ${formatMoney(Math.abs(r.balance), r.currency)}\n\n${w.closing}\n${w.signOff}\n${first(r.from)}`;
}

function Stamp() {
  // Perforated edge: white circles punched around a white square.
  const holes = [];
  const S = 60;
  const H = 70;
  for (let x = 3; x <= S; x += 6) holes.push([x, 0], [x, H]);
  for (let y = 3; y <= H; y += 6) holes.push([0, y], [S, y]);
  return (
    <View style={{ transform: [{ rotate: "4deg" }], shadowColor: p.shadow, shadowOpacity: 0.18, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
      <Svg width={S} height={H}>
        <Path d={`M0 0H${S}V${H}H0Z`} fill="#fff" />
        {holes.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={2.6} fill="#fdfefc" />
        ))}
      </Svg>
      <View style={{ position: "absolute", left: 6, top: 6, width: 48, height: 58, backgroundColor: p.credit700, alignItems: "center", justifyContent: "center", gap: 2 }}>
        <Svg width={30} height={30} viewBox="0 0 64 64">
          <G transform="translate(0 -4)">
            <Path d="M11 27a21 21 0 0 0 42 0" fill="none" stroke="#fff" strokeWidth={6.5} strokeLinecap="round" />
            <Circle cx={32} cy={32.5} r={8.5} fill="#fff" />
          </G>
        </Svg>
        <T size={7} weight="700" color="rgba(255,255,255,0.85)" ls={0.18}>
          PAYNEST
        </T>
      </View>
    </View>
  );
}

function Postmark() {
  const c = "rgba(12,110,0,0.45)";
  return (
    <Svg width={62} height={62} viewBox="0 0 62 62" style={{ position: "absolute", left: -30, bottom: -18, transform: [{ rotate: "-12deg" }] }} pointerEvents="none">
      <Circle cx={31} cy={31} r={27} fill="none" stroke={c} strokeWidth={1.5} strokeDasharray="3 2.5" />
      <Circle cx={31} cy={31} r={20} fill="none" stroke={c} strokeWidth={1} />
      <Path d="M4 26q6-4 12 0t12 0 12 0 12 0 8 0M4 36q6-4 12 0t12 0 12 0 12 0 8 0" fill="none" stroke={c} strokeWidth={1.2} />
    </Svg>
  );
}

const longDate = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
const shortDay = dateFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });

/** A personal letter on note paper, with a postage stamp and a polite sign-off. */
export function ReminderCard({ r }: { r: ReminderData }) {
  const w = reminderWords(r);
  const theyOwe = r.balance > 0;
  const m = (v: number) => formatMoney(v, r.currency);
  return (
    <View style={{ borderRadius: 22, backgroundColor: "#fdfefc", padding: 10, shadowColor: p.shadow, shadowOpacity: 0.09, shadowRadius: 18, shadowOffset: { width: 0, height: 18 }, elevation: 4, overflow: "visible" }}>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 22, overflow: "hidden" }}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="wash" cx="100%" cy="0%" rx="120%" ry="80%" fx="100%" fy="0%" gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor="rgb(220,245,208)" stopOpacity={0.55} />
              <Stop offset="0.6" stopColor="rgb(220,245,208)" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#wash)" />
        </Svg>
      </View>
      <View style={{ borderWidth: 1, borderColor: p.slate200, borderRadius: 15, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <View style={{ paddingTop: 4, flex: 1 }}>
            <T size={12} weight="600" color={p.credit800} ls={0.14}>
              {w.eyebrow.toUpperCase()}
            </T>
            <T size={13} color={p.slate500} style={{ marginTop: 4 }}>
              {longDate(r.date)}
            </T>
          </View>
          <View>
            <Stamp />
            <Postmark />
          </View>
        </View>
        <T serif size={30} color={p.ink} lh={1.25} style={{ marginTop: 24 }}>
          {w.greeting}
        </T>
        <T size={15} color={p.slate700} lh={1.625} style={{ marginTop: 12 }}>
          {w.body}
        </T>
        <View style={{ marginVertical: 24, borderTopWidth: 1, borderBottomWidth: 1, borderStyle: "dashed", borderColor: p.slate300, paddingVertical: 20, alignItems: "center" }}>
          <T size={13} weight="500" color={p.slate500}>
            {w.amountLabel}
          </T>
          <T size={44} color={theyOwe ? p.credit800 : p.ink} lh={1.1} style={{ marginTop: 4, fontFamily: "Fraunces_600SemiBold", letterSpacing: -1.5 }}>
            {m(Math.abs(r.balance))}
          </T>
        </View>
        {r.entries.length > 0 && (
          <View>
            <T size={12} weight="600" color={p.slate500} ls={0.14}>
              FROM MY NOTES
            </T>
            <View style={{ marginTop: 8, gap: 8 }}>
              {r.entries.map((e) => (
                <View key={e.id} style={{ flexDirection: "row", alignItems: "baseline", gap: 12 }}>
                  <T size={12} color={p.slate500} style={{ width: 48 }}>
                    {shortDay(e.date)}
                  </T>
                  <T size={14} color={p.slate700} style={{ flex: 1 }}>
                    {e.type === "gave" ? "I gave you" : "You gave me"}
                    {e.note ? <T size={14} color={p.slate500}>{`, ${e.note}`}</T> : null}
                  </T>
                  <T size={14} weight="600" color={p.ink} num ls={0}>
                    {m(e.amount)}
                  </T>
                </View>
              ))}
              {r.more > 0 && (
                <T size={12} color={p.slate500}>
                  and {r.more} earlier {r.more === 1 ? "entry" : "entries"}
                </T>
              )}
            </View>
          </View>
        )}
        <View style={{ marginTop: 28 }}>
          <T size={15} color={p.slate700}>
            {w.closing}
          </T>
          <T size={14} color={p.slate500} style={{ marginTop: 12 }}>
            {w.signOff}
          </T>
          <T serif size={26} color={p.ink} lh={1.25}>
            {first(r.from)}
          </T>
        </View>
      </View>
    </View>
  );
}
