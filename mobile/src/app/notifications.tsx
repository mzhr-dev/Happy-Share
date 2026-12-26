import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { NotificationsSkeleton } from "@/components/skeletons";
import { EmptyState, GroupLabel, Icon, ListCard, LoadError, Page, PageHeader, Row, Screen, T } from "@/components/ui";
import { useAct, useApi, type NotificationsResponse } from "@/lib/api";
import type { IconName } from "@/components/icons";
import { when } from "@/lib/format";
import { appPath } from "@/lib/nav";
import { useTheme, type Palette } from "@/lib/theme";

const ICONS = (t: Palette): Record<string, { icon: IconName; bg: string; fg: string }> => ({
  expense: { icon: "receipt", bg: t.credit50, fg: t.credit700 },
  payment: { icon: "swap", bg: t.sky50, fg: t.sky700 },
  request: { icon: "clock", bg: t.amber50, fg: t.amber700 },
  decision: { icon: "checkCircle", bg: t.credit50, fg: t.credit700 },
  role: { icon: "shield", bg: "#f5f3ff", fg: "#6d28d9" },
  mention: { icon: "chat", bg: t.amber50, fg: t.amber700 },
  member: { icon: "addPerson", bg: t.slate100, fg: t.slate600 },
});

function section(iso: string, now: Date) {
  const d = new Date(iso);
  const day = (x: Date) => Math.floor((x.getTime() - x.getTimezoneOffset() * 60000) / 864e5);
  const diff = day(now) - day(d);
  return diff <= 0 ? "Today" : diff === 1 ? "Yesterday" : "Earlier";
}

/** Notifications: opening the list marks everything read. */
export default function Notifications() {
  const t = useTheme();
  const q = useApi<NotificationsResponse>("/api/v1/notifications");
  const act = useAct();
  const marked = useRef(false);
  const items = q.data?.items ?? [];
  const unread = items.filter((n) => !n.readAt).length;
  useEffect(() => {
    if (q.data && unread > 0 && !marked.current) {
      marked.current = true;
      act("markAllRead");
    }
  }, [q.data, unread, act]);
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <NotificationsSkeleton />;
  const now = new Date();
  // Still shown as new for a minute after opening, since opening the list marks everything read.
  const isNew = (n: { readAt: string | null }) => !n.readAt || now.getTime() - new Date(n.readAt).getTime() < 60_000;
  const fresh = items.filter(isNew).length;
  const groups: { label: string; items: typeof items }[] = [];
  for (const n of items) {
    const label = section(n.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  const icons = ICONS(t);
  return (
    <Page>
      <PageHeader title="Notifications" subtitle={fresh ? `${fresh} new` : undefined} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        {items.length === 0 ? (
          <EmptyState icon="🔔" title="Nothing yet">
            When someone adds an expense, pays you, or a change needs your approval, you&apos;ll see it here.
          </EmptyState>
        ) : (
          <View style={{ gap: 24 }}>
            {groups.map((g) => (
              <View key={g.label}>
                <GroupLabel>{g.label}</GroupLabel>
                <ListCard>
                  {g.items.map((n) => {
                    const ic = icons[n.kind] ?? icons.member;
                    const target = appPath(n.url);
                    return (
                      <Row key={n.id} onPress={target ? () => router.push(target as never) : undefined} style={{ alignItems: "flex-start", backgroundColor: isNew(n) ? (t.dark ? "rgba(19,42,25,0.6)" : "rgba(239,251,234,0.4)") : undefined }}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: ic.bg, alignItems: "center", justifyContent: "center" }}>
                          <Icon name={ic.icon} size={19} color={ic.fg} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                            <T size={13} weight="600" color={t.slate500} numberOfLines={1} style={{ flexShrink: 1 }}>
                              {n.title}
                            </T>
                            <T size={12} color={t.slate400}>
                              {when(n.createdAt, now)}
                            </T>
                          </View>
                          <T size={15} weight={isNew(n) ? "500" : "400"} color={isNew(n) ? t.ink : t.slate700} lh={1.35} style={{ marginTop: 2 }}>
                            {n.body}
                          </T>
                        </View>
                        {isNew(n) && <View accessibilityLabel="New" style={{ marginTop: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: t.credit600 }} />}
                      </Row>
                    );
                  })}
                </ListCard>
              </View>
            ))}
          </View>
        )}
      </Screen>
    </Page>
  );
}
