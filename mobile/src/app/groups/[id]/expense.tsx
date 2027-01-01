import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { needsApproval } from "@shared/roles";
import { useExpenseForm } from "@/components/expense-form";
import { ExpenseFormSkeleton } from "@/components/skeletons";
import { Button, FormError, LoadError, Page, PageHeader, Screen } from "@/components/ui";
import { FORM_MAX_AGE, useApi, type GroupResponse } from "@/lib/api";
import { goTo } from "@/lib/nav";
import { useKeyboardHeight } from "@/lib/keyboard";
import { useTheme } from "@/lib/theme";

/** Add expense: the same form as the website, with the big green button pinned at the bottom. */
export default function NewExpense() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <ExpenseFormSkeleton />;
  return <Form id={id} data={q.data} />;
}

function Form({ id, data }: { id: string; data: GroupResponse }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const meId = data.me.memberId;
  const people = data.members.filter((m) => m.active).sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const f = useExpenseForm({
    groupId: id,
    currency: data.group.currency,
    people,
    meId,
    groupKind: data.group.kind,
    approval: needsApproval(data.group, data.me.role),
    onDone: (go) => goTo(go, `/groups/${id}`),
    inlineError: false,
  });
  // The Save button (and any message about what's missing) rides up above the keyboard,
  // and the form gets the same room at its end so every field can be scrolled into view.
  const keyboard = useKeyboardHeight();
  const lift = useAnimatedStyle(() => ({ height: Math.max(keyboard.value, insets.bottom) }));
  const room = useAnimatedStyle(() => ({ height: keyboard.value }));
  return (
    <Page>
      <PageHeader title="Add expense" subtitle={data.group.name} />
      <Screen bottom={24}>
        {f.body}
        <Animated.View style={room} />
      </Screen>
      <View style={{ borderTopWidth: 1, borderTopColor: t.rule, backgroundColor: t.paper }}>
        <View style={{ width: "100%", maxWidth: 672, alignSelf: "center", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 10 }}>
          <FormError error={f.error} />
          <Button label={f.label} onPress={f.submit} size="lg" shadow disabled={f.busy} />
        </View>
        <Animated.View style={lift} />
      </View>
    </Page>
  );
}
