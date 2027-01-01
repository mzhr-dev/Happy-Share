import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable, View, type HostInstance } from "react-native";
import { shiftMonth } from "@shared/report";
import { periodLabel, statementText, type Statement } from "@shared/statement";
import { Segmented, Select } from "@/components/form";
import { PrintedReceipt, StatementPaper } from "@/components/paper";
import { ShareFrame } from "@/components/share-frame";
import { StatementSkeleton } from "@/components/skeletons";
import { Button, Icon, LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import { tap } from "@/lib/haptics";
import { sharePicture, shareText } from "@/lib/share";
import { useTheme } from "@/lib/theme";

type StatementResponse = { statement: Statement; people: { id: string; name: string }[]; thisMonth: string };

/** One person's statement in a group: every expense and payment, as a paper receipt to share. */
export default function StatementScreen() {
  const { id, mid, period: start } = useLocalSearchParams<{ id: string; mid: string; period?: string }>();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [who, setWho] = useState(mid);
  const [period, setPeriod] = useState(start ?? "");
  const q = useApi<StatementResponse>(`/api/v1/groups/${id}/statement/${who}${period ? `?period=${period}` : ""}`);
  const shot = useRef<HostInstance>(null);
  const [sharing, setSharing] = useState(false);

  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} title="Statement" /> : <StatementSkeleton groupId={id} period={period === "all" ? "all" : "month"} />;
  const { statement: s, people, thisMonth } = q.data;
  const month = s.period === "all" ? thisMonth : s.period;

  const Arrow = ({ dir }: { dir: -1 | 1 }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? "Previous month" : "Next month"}
      onPress={() => {
        tap();
        setPeriod(shiftMonth(month, dir));
      }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.slate300, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate100 : t.sheet })}
    >
      <Icon name={dir < 0 ? "back" : "forward"} size={18} color={t.ink} />
    </Pressable>
  );

  return (
    <Page>
      <PageHeader title="Statement" subtitle={s.groupName} fallback={`/groups/${id}`} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh} bottom={150}>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", gap: 12 }}>
          {people.length > 1 && <Select title="Statement for" value={s.memberId} options={people.map((p) => ({ value: p.id, label: p.name }))} onChange={setWho} />}
          <Segmented
            value={s.period === "all" ? "all" : "month"}
            onChange={(v) => setPeriod(v === "all" ? "all" : month)}
            options={[
              { value: "month", label: "One month" },
              { value: "all", label: "All time" },
            ]}
          />
          {s.period !== "all" && (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Arrow dir={-1} />
              <T size={17} weight="600">
                {periodLabel(s.period)}
              </T>
              {s.period < thisMonth ? <Arrow dir={1} /> : <View style={{ width: 40 }} />}
            </View>
          )}
          <View style={{ marginTop: 8 }}>
            <PrintedReceipt key={`${s.memberId}-${s.period}`}>
              <StatementPaper s={s} />
            </PrintedReceipt>
          </View>
        </View>
      </Screen>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom + 8), paddingTop: 12, backgroundColor: t.paper }}>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 3 }}>
            <Button
              label={sharing ? "Preparing…" : "Share picture"}
              icon="share"
              disabled={sharing}
              onPress={async () => {
                setSharing(true);
                await sharePicture(shot, statementText(s), `${s.memberName} statement`);
                setSharing(false);
              }}
            />
          </View>
          <View style={{ flex: 2 }}>
            <Button label="Share text" kind="secondary" onPress={() => shareText(statementText(s))} />
          </View>
        </View>
      </View>
      <ShareFrame ref={shot}>
        <StatementPaper s={s} />
      </ShareFrame>
    </Page>
  );
}
