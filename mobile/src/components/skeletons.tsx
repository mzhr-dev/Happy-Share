import { createContext, useContext, useEffect } from "react";
import { View, type DimensionValue, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { paperPalette as p, useTheme } from "@/lib/theme";
import { Label, Segmented } from "./form";
import { Icon, type IconName } from "./icons";
import { MenuButton } from "./menu";
import { Tabs } from "./office/tabs";
import { PaperSheet, PaperRule } from "./paper";
import { BackButton, Card, GroupLabel, HAIR, ListCard, Logo, Page, Screen, SectionTitle, T } from "./ui";

/**
 * What each screen looks like while it loads. Every skeleton is built from the
 * same titles, cards and spacing as its screen, and only the parts that come
 * from the server are grey, so nothing jumps when the real content arrives.
 * When a screen's layout changes, change its skeleton here too.
 */

// ---------- Building blocks ----------

/** One shared pulse, so all the grey blocks on a screen breathe together. */
const PulseCtx = createContext<SharedValue<number> | null>(null);

function Loading({ children }: { children: React.ReactNode }) {
  const still = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (!still) v.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [still, v]);
  return <PulseCtx.Provider value={v}>{children}</PulseCtx.Provider>;
}

type BoneProps = { w?: DimensionValue; h: number; r?: number; color?: string; style?: ViewStyle };

/** A grey block. */
export function Bone({ w = "100%", h, r = 6, color, style }: BoneProps) {
  const t = useTheme();
  const v = useContext(PulseCtx);
  const pulse = useAnimatedStyle(() => ({ opacity: v ? v.value : 1 }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: color ?? t.slate200 }, style, pulse]} />;
}

/** A grey bar that takes the same height as a line of text of that size. */
export function Line({ size = 15, w, lh, color, style }: { size?: number; w: DimensionValue; lh?: number; color?: string; style?: ViewStyle }) {
  const box = Math.round(size * (lh ?? (size >= 24 ? 1.2 : 1.4)));
  return (
    <View style={[{ height: box, justifyContent: "center" }, style]}>
      <Bone w={w} h={Math.round(size * 0.72)} color={color} />
    </View>
  );
}

const Dot = ({ size = 36, color }: { size?: number; color?: string }) => <Bone w={size} h={size} r={size / 2} color={color} />;

/** A pill where a button will be: the same height as the real one. */
function Pill({ size = "md", w, style, color }: { size?: "sm" | "md" | "lg"; w?: DimensionValue; style?: ViewStyle; color?: string }) {
  const [py, fs] = size === "sm" ? [8, 14] : size === "lg" ? [16, 17] : [12, 16];
  return <Bone w={w} h={py * 2 + fs * 1.4} r={999} style={style} color={color} />;
}

/** An empty input box with its label. */
function Box({ label, hint, h = 50, w = "50%" }: { label?: string; hint?: string; h?: number; w?: DimensionValue }) {
  const t = useTheme();
  return (
    <View>
      {label ? <Label hint={hint}>{label}</Label> : null}
      <View style={{ height: h, borderRadius: 12, borderWidth: HAIR, borderColor: t.slate300, backgroundColor: t.sheet, justifyContent: "center", paddingHorizontal: 16 }}>
        <Bone w={w} h={h > 52 ? 18 : 12} />
      </View>
    </View>
  );
}

/** The real header: Back works straight away, only unknown text is grey. */
function Header({ title, sub = true, subtitle, right, fallback }: { title?: string; sub?: boolean; subtitle?: string; right?: IconName; fallback?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.sheet, borderBottomColor: t.rule, borderBottomWidth: HAIR, zIndex: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 }}>
        <BackButton fallback={fallback} />
        <View style={{ flex: 1, minWidth: 0 }}>
          {title ? (
            <T size={18} weight="600" numberOfLines={1}>
              {title}
            </T>
          ) : (
            <Line size={18} w={148} />
          )}
          {subtitle ? (
            <T size={12} color={t.slate500}>
              {subtitle}
            </T>
          ) : sub ? (
            <Line size={12} w={88} />
          ) : null}
        </View>
        {right && (
          <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Icon name={right} size={22} color={t.slate400} />
          </View>
        )}
      </View>
    </View>
  );
}

function Body({ children, bottom }: { children: React.ReactNode; bottom?: number }) {
  return (
    <Screen bottom={bottom} scrollEnabled={false} pointerEvents="none">
      {children}
    </Screen>
  );
}

/** Page + pulse, announced to screen readers as loading. */
function Shell({ children, bg }: { children: React.ReactNode; bg?: string }) {
  return (
    <Loading>
      <View style={{ flex: 1 }} accessibilityLabel="Loading" accessibilityState={{ busy: true }}>
        <Page bg={bg}>{children}</Page>
      </View>
    </Loading>
  );
}

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Different widths, so a list looks like real names and not a grid. */
const vary = (i: number, list: DimensionValue[]) => list[i % list.length]!;
const NAMES: DimensionValue[] = ["62%", "46%", "70%", "52%", "38%"];

/** Buttons fixed to the bottom of a screen. */
function BottomBar({ children, max = 672, pt = 32 }: { children: React.ReactNode; max?: number; pt?: number }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: pt === 32 ? undefined : t.paper }}>
      <View style={{ flexDirection: "row", gap: 12, paddingTop: pt, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom + 8), width: "100%", maxWidth: max, alignSelf: "center" }}>{children}</View>
    </View>
  );
}

// ---------- Home ----------

function TotalsBones({ labels }: { labels: [string, string] }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: 24, flexDirection: "row", gap: 12 }}>
      {labels.map((l) => (
        <Card key={l} style={{ flex: 1, minWidth: 0, padding: 16 }}>
          <T size={14} color={t.slate500}>
            {l}
          </T>
          <Line size={26} w="76%" style={{ marginTop: 4 }} />
        </Card>
      ))}
    </View>
  );
}

function PeopleBones({ n = 4 }: { n?: number }) {
  return (
    <ListCard>
      {rows(n).map((i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
          <Dot />
          <View style={{ flex: 1 }}>
            <Line size={16} w={vary(i, NAMES)} />
            <Line size={13} w={64} />
          </View>
          <Line size={15} w={56} />
        </View>
      ))}
    </ListCard>
  );
}

/** The Loans side of the home screen, under its title. */
export function LoansBones() {
  return (
    <Loading>
      <TotalsBones labels={["You'll get", "You'll give"]} />
      <SectionTitle style={{ marginTop: 40 }}>People</SectionTitle>
      <PeopleBones />
    </Loading>
  );
}

export function HomeSkeleton({ tab, wide }: { tab: "groups" | "loans"; wide: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Shell>
      <View pointerEvents="none" style={{ flex: 1 }}>
        <View style={{ paddingTop: insets.top, backgroundColor: t.sheet, borderBottomWidth: HAIR, borderBottomColor: t.rule }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Logo word={wide} />
            <View style={{ flex: 1, maxWidth: 168, minWidth: 140 }}>
              <Segmented
                size="sm"
                value={tab}
                onChange={() => {}}
                options={[
                  { value: "groups", label: "Groups" },
                  { value: "loans", label: "Loans" },
                ]}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              <View style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
                <Icon name="bell" size={22} color={t.ink} />
              </View>
              <MenuButton open={false} onPress={() => {}} />
            </View>
          </View>
        </View>
        <View style={{ flex: 1, overflow: "hidden", paddingHorizontal: 16, paddingTop: 32, width: "100%", maxWidth: 1024, alignSelf: "center" }}>
          {tab === "loans" ? (
            <>
              <T size={30} weight="600" lh={1.25}>
                Loans
              </T>
              <T size={15} color={t.slate600} style={{ marginTop: 4, maxWidth: 448 }}>
                Money you lent to someone or borrowed from them, kept apart from your groups. Only you can see this.
              </T>
              <LoansBones />
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <T size={30} weight="600" lh={1.25}>
                  Hi,
                </T>
                <Bone w={120} h={24} r={8} />
              </View>
              <TotalsBones labels={["You get back", "You owe"]} />
              <SectionTitle style={{ marginTop: 40 }}>Your groups</SectionTitle>
              <View style={{ gap: 12 }}>
                {rows(4).map((i) => (
                  <Card key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
                    <Bone w={48} h={48} r={16} />
                    <View style={{ flex: 1 }}>
                      <Line size={17} w={vary(i, NAMES)} />
                      <Line size={14} w={68} />
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Line size={12} w={60} />
                      <Line size={15} w={52} />
                    </View>
                  </Card>
                ))}
              </View>
            </>
          )}
        </View>
        <BottomBar>
          <Pill size="lg" />
        </BottomBar>
      </View>
    </Shell>
  );
}

// ---------- A group ----------

export function GroupSkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header right="more" />
      <Body bottom={130}>
        <Card pad={24}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Line size={15} w={92} />
            <Bone w={124} h={25} r={999} />
          </View>
          <Line size={44} lh={1.05} w="58%" style={{ marginTop: 8 }} />
          <View style={{ marginTop: 20, paddingTop: 16, borderTopWidth: HAIR, borderTopColor: t.rule, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Dot size={28} />
            <View style={{ flex: 1 }}>
              <Line size={15} w="60%" />
            </View>
            <Line size={15} w={56} />
          </View>
          <Pill style={{ marginTop: 20 }} />
        </Card>
        <View style={{ marginTop: 20, marginBottom: 16 }}>
          <Segmented
            value="expenses"
            onChange={() => {}}
            options={[
              { value: "expenses", label: "Expenses" },
              { value: "balances", label: "Balances" },
              { value: "chat", label: "Chat" },
            ]}
          />
        </View>
        <Line size={14} w={112} style={{ marginBottom: 8, paddingHorizontal: 4 }} />
        <ListCard>
          {rows(5).map((i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
              <Bone w={44} h={44} r={12} />
              <View style={{ flex: 1 }}>
                <Line size={16} w={vary(i, NAMES)} />
                <Line size={13} w="78%" />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Line size={11} w={58} />
                <Line size={14} w={48} />
              </View>
            </View>
          ))}
        </ListCard>
      </Body>
      <BottomBar>
        <Pill size="lg" />
      </BottomBar>
    </Shell>
  );
}

// ---------- Chat ----------

/** Who wrote each bubble, how wide its lines are, and whether it carries a quoted expense. */
const TALK: { mine?: boolean; lines: number[]; quote?: boolean; name?: boolean; last?: boolean }[] = [
  { lines: [150], name: true },
  { lines: [214, 120], last: true },
  { mine: true, lines: [176], last: true },
  { lines: [96], quote: true, name: true, last: true },
  { mine: true, lines: [206, 148] },
  { mine: true, lines: [112], last: true },
  { lines: [188], name: true, last: true },
];

export function ChatSkeleton({ groupId }: { groupId: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Bars inside a bubble need to stand out from the bubble's own colour.
  const onOther = t.dark ? "#2f3d34" : "#d9e0d6";
  const onMine = "rgba(255,255,255,0.32)";
  const R = 20;
  return (
    <Shell bg={t.chatBg}>
      <Header fallback={`/groups/${groupId}`} />
      {/* Fills from the bottom up, like the chat itself. */}
      <View pointerEvents="none" style={{ flex: 1, overflow: "hidden", justifyContent: "flex-end", padding: 12, width: "100%", maxWidth: 672, alignSelf: "center" }}>
        <Line size={12} w={104} style={{ alignItems: "center", marginVertical: 16 }} />
        {TALK.map((m, i) => {
          const bar = m.mine ? onMine : onOther;
          const first = i === 0 || !!TALK[i - 1]!.last;
          return (
            <View key={i} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, justifyContent: m.mine ? "flex-end" : "flex-start", marginTop: first ? 12 : 2 }}>
              {!m.mine && (m.last ? <Dot size={28} /> : <View style={{ width: 28 }} />)}
              <View style={{ maxWidth: "80%" }}>
                {m.name && <Line size={12} w={72} style={{ marginLeft: 12, marginBottom: 4 }} />}
                <View
                  style={{
                    borderRadius: R,
                    ...(m.mine ? { borderTopRightRadius: first ? 6 : R, borderBottomRightRadius: m.last ? R : 6 } : { borderTopLeftRadius: first ? 6 : R, borderBottomLeftRadius: m.last ? R : 6 }),
                    backgroundColor: m.mine ? t.mine : t.bubble,
                    opacity: m.mine ? 0.75 : 1,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                  }}
                >
                  {m.quote && (
                    <View style={{ width: 232, marginBottom: 6, borderRadius: 16, backgroundColor: t.bubbleCard, padding: 10, flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <Bone w={36} h={36} r={12} color={onOther} />
                      <View style={{ flex: 1 }}>
                        <Line size={14} w="80%" color={onOther} />
                        <Line size={12} w="60%" color={onOther} />
                      </View>
                      <Line size={14} w={34} color={onOther} />
                    </View>
                  )}
                  {m.lines.map((w, j) => (
                    <Line key={j} size={15} lh={1.35} w={w} color={bar} />
                  ))}
                  {m.last && <Line size={11} w={40} color={bar} style={{ alignItems: "flex-end", marginTop: 2 }} />}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      {/* The message box, already in place. */}
      <View pointerEvents="none" style={{ borderTopWidth: HAIR, borderTopColor: t.rule, backgroundColor: t.chatBg, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, width: "100%", maxWidth: 672, alignSelf: "center", paddingHorizontal: 12, paddingVertical: 10 }}>
          <View style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}>
            <Icon name="plus" size={22} color={t.slate400} />
          </View>
          <View style={{ flex: 1, height: 42, borderRadius: 21, backgroundColor: t.bubble, justifyContent: "center", paddingHorizontal: 16 }}>
            <T size={16} color={t.slate400} numberOfLines={1}>
              Message · type @ to tag
            </T>
          </View>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.bubble, alignItems: "center", justifyContent: "center" }}>
            <Icon name="arrowUp" size={20} color={t.slate400} stroke={2.4} />
          </View>
        </View>
      </View>
    </Shell>
  );
}

/** The expenses and payments to pick from in "Quote in chat". */
export function QuoteBones() {
  return (
    <Loading>
      {rows(5).map((i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8, paddingVertical: 10 }}>
          <Dot size={28} />
          <View style={{ flex: 1 }}>
            <Line size={14} w={vary(i, NAMES)} />
            <Line size={12} w="40%" />
          </View>
          <Line size={14} w={44} />
        </View>
      ))}
    </Loading>
  );
}

// ---------- Forms in a group ----------

function ExpenseBones() {
  const t = useTheme();
  return (
    <>
      <Card style={{ padding: 20, gap: 24 }}>
        <Box label="What was it for?" w="66%" />
        <Box label="How much?" h={58} w={64} />
        <View>
          <Label>Who paid?</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[64, 84, 72].map((w) => (
              <Bone key={w} w={w} h={42} r={999} />
            ))}
          </View>
        </View>
        <View style={{ borderRadius: 16, backgroundColor: t.slate50, borderWidth: HAIR, borderColor: t.rule, paddingHorizontal: 16, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T size={12} weight="500" color={t.slate500}>
              Split
            </T>
            <Line size={15} w="62%" />
          </View>
          <Line size={14} w={52} />
        </View>
      </Card>
      <Card style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 16 }}>
        <Line size={15} w={112} />
      </Card>
    </>
  );
}

/** The edit form under a receipt, while it gets the newest copy. */
export function EditBones() {
  return (
    <Loading>
      <ExpenseBones />
    </Loading>
  );
}

export function ExpenseFormSkeleton({ title = "Add expense" }: { title?: string }) {
  return (
    <Shell>
      <Header title={title} />
      <Body bottom={24}>
        <ExpenseBones />
      </Body>
      <SaveBar />
    </Shell>
  );
}

/** The Save button pinned under a form. */
function SaveBar() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={{ borderTopWidth: 1, borderTopColor: t.rule, backgroundColor: t.paper, paddingBottom: insets.bottom }}>
      <View style={{ width: "100%", maxWidth: 672, alignSelf: "center", paddingHorizontal: 16, paddingVertical: 12 }}>
        <Pill size="lg" />
      </View>
    </View>
  );
}

export function SettleSkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header title="Settle up" />
      <Body>
        <T size={14} color={t.slate600} style={{ marginBottom: 16 }}>
          Once money is handed over (cash, bank transfer or a payment app), save it here so Paynest takes it off what they owe.
        </T>
        <Card style={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Box label="Who paid" h={48} w="70%" />
            </View>
            <T size={16} color={t.slate400} style={{ paddingBottom: 12 }}>
              →
            </T>
            <View style={{ flex: 1 }}>
              <Box label="Who received" h={48} w="70%" />
            </View>
          </View>
          <Box label="Amount" w={56} />
          <Box label="Date" h={48} w="40%" />
          <Box label="Note" hint="(optional)" w="46%" />
          <Pill />
        </Card>
      </Body>
    </Shell>
  );
}

export function SettingsSkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header title="Group settings" />
      <Body>
        <View style={{ gap: 28 }}>
          <View>
            <SectionTitle style={{ marginBottom: 8 }}>Group</SectionTitle>
            <Card style={{ padding: 16, gap: 20 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 }}>
                {rows(12).map((i) => (
                  <View key={i} style={{ width: `${100 / 6}%`, padding: 4 }}>
                    <View style={{ aspectRatio: 1 }}>
                      <Bone h={0} r={16} style={{ height: "100%" }} />
                    </View>
                  </View>
                ))}
              </View>
              <Box label="Group name" />
              <View>
                <Label>Group type</Label>
                <View style={{ gap: 8 }}>
                  {rows(3).map((i) => (
                    <Bone key={i} h={74} r={16} />
                  ))}
                </View>
              </View>
              <Box label="Currency" h={48} w="60%" />
              <View style={{ borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 16 }}>
                {rows(3).map((i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Line size={15} w="74%" />
                      <Line size={13} w="92%" />
                    </View>
                    <Bone w={48} h={28} r={999} />
                  </View>
                ))}
              </View>
              <Pill />
            </Card>
          </View>
          <View>
            <Line size={17} w={96} style={{ marginBottom: 8 }} />
            <PeopleBones n={3} />
          </View>
        </View>
      </Body>
    </Shell>
  );
}

// ---------- Lists in a group ----------

export function ActivitySkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header title="Change history" />
      <Body>
        <T size={14} color={t.slate600} style={{ marginBottom: 12 }}>
          Every add, edit and delete in this group, so everyone can see who changed what.
        </T>
        <ListCard>
          {rows(8).map((i) => (
            <View key={i} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
              <Line size={15} w={vary(i, ["84%", "66%", "92%", "74%"])} />
              <Line size={12} w={116} />
            </View>
          ))}
        </ListCard>
      </Body>
    </Shell>
  );
}

export function ApprovalsSkeleton() {
  return (
    <Shell>
      <Header />
      <Body>
        <Line size={17} w={104} style={{ marginBottom: 4 }} />
        <Line size={14} w="86%" style={{ marginBottom: 12 }} />
        <View style={{ gap: 12 }}>
          {rows(3).map((i) => (
            <Card key={i} pad={16}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Dot />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Line size={16} w={72} />
                    <Bone w={78} h={18} r={999} />
                  </View>
                  <Line size={15} w={vary(i, ["78%", "60%", "70%"])} style={{ marginTop: 4 }} />
                  <Line size={13} w="50%" />
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                <Pill size="sm" w={96} />
                <Pill size="sm" w={84} />
              </View>
            </Card>
          ))}
        </View>
      </Body>
    </Shell>
  );
}

export function RecurringSkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header title="Repeating bills" />
      <Body>
        <T size={14} color={t.slate600} style={{ marginBottom: 16 }}>
          Bills like rent, WiFi or a maid are added to the group automatically on their date, with the same people and split.
        </T>
        <View style={{ gap: 12 }}>
          {rows(3).map((i) => (
            <Card key={i} pad={16}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Bone w={28} h={28} r={8} />
                <View style={{ flex: 1 }}>
                  <Line size={16} w={vary(i, ["56%", "40%", "64%"])} />
                  <Line size={14} w="72%" />
                  <Line size={12} w="88%" style={{ marginTop: 4 }} />
                  <Line size={12} w="48%" style={{ marginTop: 4 }} />
                </View>
                <Line size={16} w={60} />
              </View>
              <View style={{ marginTop: 12, flexDirection: "row", gap: 8, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 12 }}>
                <Pill size="sm" w={80} />
                <Pill size="sm" w={60} />
              </View>
            </Card>
          ))}
        </View>
      </Body>
    </Shell>
  );
}

/** ‹ December 2026 › */
function MonthBar() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Dot size={40} />
      <Line size={18} w={136} />
      <Dot size={40} />
    </View>
  );
}

export function ReportSkeleton() {
  const t = useTheme();
  const white = "rgba(255,255,255,0.35)";
  return (
    <Shell>
      <Header title="Monthly report" />
      <Body bottom={130}>
        <View style={{ marginBottom: 16 }}>
          <MonthBar />
        </View>
        <View style={{ borderRadius: 24, padding: 24, backgroundColor: t.cover }}>
          <T size={14} color="rgba(255,255,255,0.85)">
            Spent this month
          </T>
          <Line size={40} lh={1.05} w="56%" color={white} style={{ marginTop: 4 }} />
          <Line size={14} w={84} color={white} style={{ marginTop: 4 }} />
        </View>
        <SectionTitle style={{ marginTop: 24, marginBottom: 8 }}>By category</SectionTitle>
        <Card style={{ padding: 16, gap: 12 }}>
          {rows(4).map((i) => (
            <View key={i}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Line size={15} w={vary(i, [132, 96, 116, 84])} />
                <Line size={15} w={84} />
              </View>
              <View style={{ marginTop: 4, height: 8, borderRadius: 4, backgroundColor: t.slate100 }}>
                <Bone h={8} r={4} w={vary(i, ["100%", "64%", "42%", "20%"])} />
              </View>
            </View>
          ))}
        </Card>
        <SectionTitle style={{ marginTop: 24, marginBottom: 4 }}>Each person</SectionTitle>
        <T size={12} color={t.slate500} style={{ marginBottom: 8 }}>
          Share: their part of what was bought. Paid: what they paid from their own pocket.
        </T>
        <ListCard>
          {rows(3).map((i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 }}>
              <Line size={15} w={vary(i, [92, 64, 78])} />
              <View style={{ flexDirection: "row", gap: 40 }}>
                <Line size={15} w={52} />
                <Line size={15} w={52} />
              </View>
            </View>
          ))}
        </ListCard>
      </Body>
      <BottomBar>
        <View style={{ flex: 3 }}>
          <Pill />
        </View>
        <View style={{ flex: 2 }}>
          <Pill />
        </View>
      </BottomBar>
    </Shell>
  );
}

// ---------- Paper ----------

const INK = p.slate200; // paper stays light in dark mode, and so do its bars

function PaperLines({ n, wide = [92, 64, 78] }: { n: number; wide?: number[] }) {
  return (
    <>
      {rows(n).map((i) => (
        <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Line size={14} lh={1.6} w={wide[i % wide.length]!} color={INK} />
          <Line size={14} lh={1.6} w={52} color={INK} />
        </View>
      ))}
    </>
  );
}

function PaperTotal({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
      <T mono size={15} weight="500" color={p.ink}>
        {label}
      </T>
      <Line size={28} w={104} color={INK} />
    </View>
  );
}

/** The printer slot with the paper already out. */
function Printer({ children, px }: { children: React.ReactNode; px?: number }) {
  return (
    <View>
      <View style={{ height: 12, borderRadius: 999, backgroundColor: p.ink, zIndex: 2 }} />
      <View style={{ marginTop: -6, paddingHorizontal: 10, paddingBottom: 28 }}>
        <PaperSheet px={px}>{children}</PaperSheet>
      </View>
    </View>
  );
}

export function ReceiptSkeleton() {
  return (
    <Shell>
      <Header title="Receipt" />
      <Body>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", paddingTop: 8 }}>
          <Printer>
            <View style={{ alignItems: "center" }}>
              <Line size={13} w={84} color={INK} />
              <Line size={12} w={172} color={INK} />
              <View style={{ marginTop: 20 }}>
                <Dot size={56} color={INK} />
              </View>
              <Line size={20} w={148} color={INK} style={{ marginTop: 12 }} />
              <Line size={13} w={104} color={INK} />
            </View>
            <PaperRule />
            <T mono size={12} color={p.slate500}>
              Paid by
            </T>
            <PaperLines n={1} />
            <Line size={12} w={156} color={INK} style={{ marginTop: 12 }} />
            <PaperLines n={3} />
            <PaperRule />
            <PaperTotal label="Total" />
            <PaperRule />
            <Line size={12} w={124} color={INK} style={{ alignItems: "center" }} />
          </Printer>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pill style={{ flex: 1 }} />
            <Pill style={{ flex: 1 }} />
          </View>
          <Pill style={{ marginTop: 12 }} />
        </View>
      </Body>
    </Shell>
  );
}

export function StatementSkeleton({ groupId, period }: { groupId: string; period: "month" | "all" }) {
  return (
    <Shell>
      <Header title="Statement" fallback={`/groups/${groupId}`} />
      <Body bottom={150}>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", gap: 12 }}>
          <Box h={48} w="40%" />
          <Segmented
            value={period}
            onChange={() => {}}
            options={[
              { value: "month", label: "One month" },
              { value: "all", label: "All time" },
            ]}
          />
          {period === "month" && <MonthBar />}
          <View style={{ marginTop: 8 }}>
            <Printer px={22}>
              <View style={{ alignItems: "center" }}>
                <Line size={13} w={84} color={INK} />
                <Line size={12} w={140} color={INK} />
                <Line size={20} w={124} color={INK} style={{ marginTop: 18 }} />
                <Line size={13} w={104} color={INK} />
              </View>
              <PaperRule />
              <View style={{ gap: 8 }}>
                {rows(4).map((i) => (
                  <View key={i}>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <Line size={12} lh={1.75} w={42} color={INK} style={{ width: 50 }} />
                      <View style={{ flex: 1 }}>
                        <Line size={14} lh={1.6} w={vary(i, ["62%", "44%", "54%"])} color={INK} />
                      </View>
                      <Line size={14} lh={1.6} w={48} color={INK} />
                    </View>
                    <Line size={11} w={112} color={INK} style={{ paddingLeft: 58 }} />
                  </View>
                ))}
              </View>
              <PaperRule />
              <PaperLines n={4} wide={[136, 128, 108, 136]} />
              <PaperRule />
              <PaperTotal label="Balance now" />
            </Printer>
          </View>
        </View>
      </Body>
      <BottomBar max={448 + 32} pt={12}>
        <View style={{ flex: 3 }}>
          <Pill />
        </View>
        <View style={{ flex: 2 }}>
          <Pill />
        </View>
      </BottomBar>
    </Shell>
  );
}

// ---------- Loans ----------

export function LoanSkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header subtitle="Loans" fallback="/home?tab=loans" />
      <Body bottom={64}>
        <View style={{ gap: 24 }}>
          <View style={{ borderRadius: 24, paddingHorizontal: 20, paddingVertical: 24, alignItems: "center", backgroundColor: t.slate100 }}>
            <Dot size={48} />
            <Line size={15} w={120} style={{ marginTop: 12 }} />
            <Line size={40} lh={1.1} w={168} style={{ marginTop: 4 }} />
            <View style={{ marginTop: 20, flexDirection: "row", gap: 8, width: "100%", maxWidth: 384 }}>
              <Bone h={50} r={999} style={{ flex: 1 }} />
              <Bone h={50} r={999} style={{ flex: 1 }} />
            </View>
            <Line size={14} w={128} style={{ marginTop: 4, paddingVertical: 20 }} />
          </View>
          <View>
            <SectionTitle style={{ marginBottom: 8 }}>History</SectionTitle>
            <PeopleBones n={4} />
          </View>
        </View>
      </Body>
    </Shell>
  );
}

export function LoanEntrySkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header title="Add amount" />
      <Body>
        <Card style={{ padding: 20, gap: 20 }}>
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {["↑ You gave", "↓ You got"].map((l) => (
                <View key={l} style={{ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: t.rule, backgroundColor: t.sheet, paddingHorizontal: 14, paddingVertical: 12 }}>
                  <T size={16} weight="600" color={t.slate600}>
                    {l}
                  </T>
                  <Line size={12} lh={1.35} w="94%" style={{ marginTop: 2 }} />
                  <Line size={12} lh={1.35} w="60%" />
                </View>
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Box label="Amount" w={40} />
              </View>
              <View style={{ flex: 1 }}>
                <Box label="Date" h={48} w="80%" />
              </View>
            </View>
            <Box label="Note" hint="(optional)" />
          </View>
          <Pill />
        </Card>
      </Body>
    </Shell>
  );
}

export function ReminderSkeleton() {
  return (
    <Shell>
      <Header title="Reminder" />
      <Body bottom={64}>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", paddingTop: 8 }}>
          <View style={{ borderRadius: 22, backgroundColor: "#fdfefc", padding: 10 }}>
            <View style={{ borderWidth: 1, borderColor: p.slate200, borderRadius: 15, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 24 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ paddingTop: 4 }}>
                  <Line size={12} w={140} color={INK} />
                  <Line size={13} w={108} color={INK} style={{ marginTop: 4 }} />
                </View>
                <Bone w={54} h={64} r={4} color={INK} />
              </View>
              <Line size={30} lh={1.25} w={156} color={INK} style={{ marginTop: 24 }} />
              <View style={{ marginTop: 12 }}>
                {(["100%", "94%", "58%"] as const).map((w) => (
                  <Line key={w} size={15} lh={1.625} w={w} color={INK} />
                ))}
              </View>
              <View style={{ marginVertical: 24, borderTopWidth: 1, borderBottomWidth: 1, borderStyle: "dashed", borderColor: p.slate300, paddingVertical: 20, alignItems: "center" }}>
                <Line size={13} w={88} color={INK} />
                <Line size={44} lh={1.1} w={150} color={INK} style={{ marginTop: 4 }} />
              </View>
              <PaperLines n={3} wide={[172, 140, 156]} />
              <Line size={15} w={148} color={INK} style={{ marginTop: 28 }} />
            </View>
          </View>
          <Line size={14} w={196} style={{ alignItems: "center", marginTop: 20, marginBottom: 16 }} />
          <View style={{ gap: 12 }}>
            <Pill />
            <Pill />
          </View>
        </View>
      </Body>
    </Shell>
  );
}

// ---------- Everything else ----------

export function NotificationsSkeleton() {
  return (
    <Shell>
      <Header title="Notifications" sub={false} />
      <Body>
        <View style={{ gap: 24 }}>
          {[3, 4].map((n) => (
            <View key={n}>
              <Line size={14} w={72} style={{ marginBottom: 8, paddingHorizontal: 4 }} />
              <ListCard>
                {rows(n).map((i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                    <Dot size={40} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                        <Line size={13} w={vary(i, [92, 72, 108])} />
                        <Line size={12} w={40} />
                      </View>
                      <Line size={15} lh={1.35} w={vary(i, ["94%", "82%", "88%"])} style={{ marginTop: 2 }} />
                      {i % 2 === 0 && <Line size={15} lh={1.35} w="46%" />}
                    </View>
                  </View>
                ))}
              </ListCard>
            </View>
          ))}
        </View>
      </Body>
    </Shell>
  );
}

export function JoinSkeleton() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Shell>
      <View style={{ flex: 1, paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        <Logo />
        <View style={{ flex: 1, justifyContent: "center", width: "100%", maxWidth: 448, alignSelf: "center" }}>
          <T size={14} color={t.slate500}>
            You&apos;ve been invited to
          </T>
          <Line size={24} w="56%" style={{ marginBottom: 4 }} />
          <Line size={14} w="74%" style={{ marginBottom: 24 }} />
          <Card style={{ padding: 20, gap: 16 }}>
            <View style={{ gap: 8 }}>
              <Line size={15} w="70%" />
              {rows(3).map((i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: 1, borderColor: t.slate200, paddingHorizontal: 12, paddingVertical: 10 }}>
                  <Dot size={28} />
                  <Line size={16} w={vary(i, [92, 116, 168])} />
                </View>
              ))}
            </View>
            <Pill />
          </Card>
        </View>
      </View>
    </Shell>
  );
}

/** The round photo on the account card. */
export function PhotoBone({ size }: { size: number }) {
  return (
    <Loading>
      <Dot size={size} />
    </Loading>
  );
}

/** The name and email on the account card. */
export function AccountNameBones() {
  return (
    <Loading>
      <Line size={20} w="68%" />
      <Line size={14} w="86%" />
    </Loading>
  );
}

export function ProfileSkeleton() {
  return (
    <Shell>
      <Header title="Name, photo and email" sub={false} />
      <Body bottom={64}>
        <View style={{ gap: 24 }}>
          <Card style={{ padding: 20, alignItems: "center", gap: 14 }}>
            <Dot size={96} />
            <Pill w={150} />
          </Card>
          <View>
            <GroupLabel>Your name</GroupLabel>
            <Card style={{ padding: 16, gap: 14 }}>
              <Box label="First name" />
              <Box label="Last name" w="36%" />
              <Pill />
            </Card>
          </View>
          <View>
            <GroupLabel>Email</GroupLabel>
            <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 }}>
              <Line size={15} w={184} />
              <Bone w={46} h={21} r={999} />
            </Card>
            <Pill style={{ marginTop: 12 }} />
          </View>
        </View>
      </Body>
    </Shell>
  );
}

/** Signed-in devices, inside their card. */
export function DeviceBones() {
  const t = useTheme();
  return (
    <Loading>
      {rows(2).map((i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? HAIR : 0, borderTopColor: t.rule }}>
          <Bone w={36} h={36} r={12} />
          <View style={{ flex: 1 }}>
            <Line size={15} w={vary(i, ["48%", "62%"])} />
            <Line size={13} w={vary(i, ["66%", "54%"])} />
          </View>
        </View>
      ))}
    </Loading>
  );
}

export function SecuritySkeleton() {
  return (
    <Shell>
      <Header title="Password and devices" sub={false} />
      <Body bottom={64}>
        <View style={{ gap: 24 }}>
          <View>
            <GroupLabel>Password</GroupLabel>
            <Card style={{ padding: 16, gap: 14 }}>
              <Line size={14} lh={1.45} w="92%" />
              <Box label="New password" hint="At least 8 characters" w="0%" />
              <Box label="Type it again" w="0%" />
              <Pill />
            </Card>
          </View>
          <View>
            <GroupLabel>Where you&apos;re signed in</GroupLabel>
            <Card style={{ padding: 0, overflow: "hidden" }}>
              <DeviceBones />
            </Card>
          </View>
        </View>
      </Body>
    </Shell>
  );
}

/** The dark card at the top of the salaries and budget screens. */
function CoverBones({ label }: { label: string }) {
  const t = useTheme();
  const white = "rgba(255,255,255,0.35)";
  return (
    <View style={{ borderRadius: 24, padding: 24, backgroundColor: t.cover }}>
      <T size={14} color="rgba(255,255,255,0.85)">
        {label}
      </T>
      <Line size={40} lh={1.05} w="56%" color={white} style={{ marginTop: 4 }} />
      <View style={{ marginTop: 16, gap: 8 }}>
        <Bone h={8} r={4} color={white} />
        <Line size={14} w={150} color={white} />
      </View>
    </View>
  );
}

export function SalarySkeleton() {
  const t = useTheme();
  return (
    <Shell>
      <Header />
      <Body>
        <View style={{ marginBottom: 16 }}>
          <MonthBar />
        </View>
        <View style={{ gap: 24 }}>
          <Card pad={20}>
            <Line size={15} w={96} />
            <Line size={40} lh={1.05} w="52%" style={{ marginTop: 4 }} />
            <View style={{ marginTop: 20, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 8 }}>
              {rows(3).map((i) => (
                <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Line size={15} w={vary(i, [56, 108, 132])} />
                  <Line size={15} w={72} />
                </View>
              ))}
            </View>
          </Card>
          <Card style={{ padding: 20, gap: 16 }}>
            <Line size={17} w="64%" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {rows(3).map((i) => (
                <Bone key={i} w={vary(i, [92, 116, 104])} h={42} r={999} />
              ))}
            </View>
            <Box label="Amount" w="30%" />
            <Box label="Date" h={48} w="44%" />
            <Box label="Note" hint="(optional)" />
            <Pill />
          </Card>
        </View>
      </Body>
    </Shell>
  );
}

export function BudgetSkeleton() {
  return (
    <Shell>
      <Header title="Home budget" />
      <Body>
        <View style={{ marginBottom: 16 }}>
          <MonthBar />
        </View>
        <CoverBones label="Left to spend" />
        <SectionTitle style={{ marginTop: 24, marginBottom: 8 }}>By category</SectionTitle>
        <Card style={{ padding: 20, gap: 16 }}>
          {rows(4).map((i) => (
            <View key={i}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Line size={15} w={vary(i, [132, 96, 116, 84])} />
                <Line size={15} w={104} />
              </View>
              <Bone h={8} r={4} style={{ marginTop: 6 }} />
            </View>
          ))}
        </Card>
      </Body>
    </Shell>
  );
}

// ---------- An office ----------

export function OfficeSkeleton() {
  return (
    <Shell>
      <Header sub={false} right="more" />
      <View pointerEvents="none">
        <Tabs id="" tab="ledger" manages meId="" />
      </View>
      <Body bottom={130}>
        <LedgerBones manages />
      </Body>
      <BottomBar>
        <View style={{ flex: 1 }}>
          <Pill size="lg" />
        </View>
        <View style={{ flex: 1 }}>
          <Pill size="lg" />
        </View>
      </BottomBar>
    </Shell>
  );
}

/** A month's big number with the lines under it. */
function TotalBones({ lines, bar }: { lines: number; bar?: boolean }) {
  const t = useTheme();
  return (
    <Card pad={20}>
      <Line size={15} w={124} />
      <Line size={42} lh={1.05} w="56%" style={{ marginTop: 4 }} />
      {bar && <Bone h={12} style={{ marginTop: 20 }} />}
      {lines > 0 && (
        <View style={{ marginTop: bar ? 16 : 20, gap: bar ? 10 : 8, ...(bar ? null : { borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16 }) }}>
          {rows(lines).map((i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Line size={15} w={vary(i, [84, 104, 72])} />
              <Line size={15} w={vary(i, [72, 60, 68])} />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

function EntryBones({ n, icon = 40 }: { n: number; icon?: number }) {
  return (
    <ListCard>
      {rows(n).map((i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Bone w={icon} h={icon} r={12} />
          <View style={{ flex: 1 }}>
            <Line size={16} w={vary(i, NAMES)} />
            <Line size={13} w={vary(i, ["48%", "66%", "40%"])} />
          </View>
          <Line size={15} w={64} />
        </View>
      ))}
    </ListCard>
  );
}

/** The ledger of a month, under the office's tabs. */
export function LedgerBones({ manages }: { manages: boolean }) {
  return (
    <Loading>
      <View style={{ marginBottom: 16 }}>
        <MonthBar />
      </View>
      <TotalBones lines={manages ? 3 : 0} bar={manages} />
      <Card style={{ marginTop: 16, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Box h={48} w="70%" />
        </View>
        <View style={{ width: 92 }}>
          <Box h={48} />
        </View>
        <Pill w={64} />
      </Card>
      <Line size={14} w={64} style={{ marginTop: 20, marginBottom: 8, paddingHorizontal: 4 }} />
      <EntryBones n={4} />
    </Loading>
  );
}

export function StaffBones() {
  return (
    <Loading>
      <View style={{ marginBottom: 16 }}>
        <MonthBar />
      </View>
      <TotalBones lines={3} />
      <View style={{ marginTop: 20 }}>
        <PeopleBones />
      </View>
    </Loading>
  );
}

export function RepeatingBones() {
  return (
    <Loading>
      <Line size={15} w="92%" />
      <Line size={15} w="48%" style={{ marginBottom: 16 }} />
      <EntryBones n={3} icon={44} />
    </Loading>
  );
}

export function IncomeSkeleton({ title }: { title: string }) {
  return (
    <Shell>
      <Header title={title} />
      <Body bottom={24}>
        <Card style={{ padding: 20, gap: 20 }}>
          <Box label="What came in?" w="66%" />
          <Box label="How much?" h={58} w={64} />
          <Box label="Date" h={48} w="44%" />
          <Box label="Who brought it in?" hint="(optional)" h={48} w="56%" />
        </Card>
      </Body>
      <SaveBar />
    </Shell>
  );
}

export function StaffFormSkeleton({ title }: { title: string }) {
  return (
    <Shell>
      <Header title={title} />
      <Body bottom={24}>
        <Card style={{ padding: 20, gap: 20 }}>
          <Box label="Name" w="44%" />
          <Box label="Job" hint="(optional)" />
        </Card>
        <Card style={{ marginTop: 16, padding: 20, gap: 20 }}>
          <View>
            <Label>How are they paid?</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", margin: -4 }}>
              {rows(4).map((i) => (
                <View key={i} style={{ width: "50%", padding: 4 }}>
                  <Bone h={52} r={16} />
                </View>
              ))}
            </View>
          </View>
          <Box label="Salary a month" h={58} w={64} />
        </Card>
      </Body>
      <SaveBar />
    </Shell>
  );
}
