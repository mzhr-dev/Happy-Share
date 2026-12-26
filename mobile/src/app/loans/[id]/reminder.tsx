import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Linking, View, type HostInstance } from "react-native";
import { loanBalance } from "@shared/loans";
import { ReminderCard, reminderText, type ReminderData } from "@/components/paper";
import { sharePicture } from "@/lib/share";
import { ReminderSkeleton } from "@/components/skeletons";
import { Button, Card, LoadError, Page, PageHeader, Screen, T } from "@/components/ui";
import { useApi, type LoanResponse } from "@/lib/api";
import { useTheme } from "@/lib/theme";

const SHOW = 4; // entries listed on the letter

/** The reminder letter (or note of thanks), shared as a picture. */
export default function Reminder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const q = useApi<LoanResponse>(`/api/v1/loans/${id}`);
  const shot = useRef<HostInstance>(null);
  const [busy, setBusy] = useState(false);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ReminderSkeleton />;
  const { person, entries, me } = q.data;
  const balance = loanBalance(entries);
  const first = person.name.split(" ")[0];
  const r: ReminderData = {
    to: person.name,
    from: me,
    balance,
    currency: person.currency,
    date: new Date(),
    entries: entries.slice(0, SHOW),
    more: Math.max(0, entries.length - SHOW),
  };
  return (
    <Page>
      <PageHeader title={balance > 0 ? "Reminder" : "Note"} subtitle={person.name} />
      <Screen bottom={64}>
        <View style={{ width: "100%", maxWidth: 448, alignSelf: "center", paddingTop: 8 }}>
          {balance === 0 ? (
            <Card style={{ paddingHorizontal: 20, paddingVertical: 32 }}>
              <T size={15} color={t.slate600} center>
                You and {first} are all settled, so there&apos;s nothing to remind them about.
              </T>
            </Card>
          ) : (
            <>
              <ReminderCard r={r} />
              <T size={14} color={t.slate500} center style={{ marginTop: 20, marginBottom: 16 }}>
                {balance > 0 ? `Send this to ${first} as a picture.` : `Let ${first} know you haven't forgotten.`}
              </T>
              <View style={{ gap: 12 }}>
                <Button
                  label={busy ? "Preparing…" : "Share as picture"}
                  icon="share"
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    await sharePicture(shot, reminderText(r), balance > 0 ? `Reminder for ${first}` : `Note for ${first}`);
                    setBusy(false);
                  }}
                />
                <Button label="Send as text instead" kind="secondary" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(reminderText(r))}`)} />
              </View>
            </>
          )}
        </View>
      </Screen>
      {balance !== 0 && (
        <View pointerEvents="none" style={{ position: "absolute", left: -10000, top: 0 }}>
          <View ref={shot} collapsable={false} style={{ width: 420, backgroundColor: "#eef2ec", padding: 32 }}>
            <ReminderCard r={r} />
          </View>
        </View>
      )}
    </Page>
  );
}
