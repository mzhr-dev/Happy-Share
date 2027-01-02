import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { CURRENCIES, toMajorString } from "@shared/money";
import { PAY_TYPES, payTypeOf, type PayType } from "@shared/office";
import { monthKey, monthLabel, shiftMonth } from "@shared/report";
import type { SalaryPersonPage } from "@shared/salary";
import { Field, Hint, Label, Select } from "@/components/form";
import { FormScreen } from "@/components/form-screen";
import { StaffFormSkeleton } from "@/components/skeletons";
import { Card, LoadError, T } from "@/components/ui";
import { FORM_MAX_AGE, useAct, useApi, type GroupResponse } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** Someone who works here: name, job and how they're paid. /staff/new adds a person. */
export default function Staff() {
  const { id, mid } = useLocalSearchParams<{ id: string; mid: string }>();
  const fresh = mid === "new";
  const g = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  const q = useApi<SalaryPersonPage>(fresh ? null : `/api/v1/groups/${id}/salary/${mid}`, { maxAge: FORM_MAX_AGE });
  if (g.data && (fresh || q.data)) return <Form id={id} g={g.data} d={q.data} />;
  const error = g.error || q.error;
  return error ? <LoadError error={error} onRetry={() => (g.reload(), q.reload())} /> : <StaffFormSkeleton title={fresh ? "Add staff" : "Job and pay"} />;
}

function Form({ id, g, d }: { id: string; g: GroupResponse; d: SalaryPersonPage | null }) {
  const t = useTheme();
  const act = useAct();
  const thisMonth = d?.thisMonth ?? monthKey(new Date());
  const had = d ? payTypeOf(d.sheet.salary, d.member.percent) : "salary";
  const [name, setName] = useState(d?.member.name ?? "");
  const [job, setJob] = useState(d?.member.job ?? "");
  // Never set: start on "Salary", the usual case.
  const [pay, setPay] = useState<PayType>(had === "none" && d?.sheet.salary === null ? "salary" : had);
  const [salary, setSalary] = useState(d?.sheet.salary ? toMajorString(d.sheet.salary) : "");
  const [commission, setCommission] = useState(d?.member.percent != null ? String(d.member.percent) : "");
  const [from, setFrom] = useState(thisMonth);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const symbol = CURRENCIES[g.group.currency]?.symbol ?? g.group.currency;
  const earnsSalary = pay === "salary" || pay === "both";
  const earnsCommission = pay === "commission" || pay === "both";
  return (
    <FormScreen
      title={d ? "Job and pay" : "Add staff"}
      subtitle={d ? d.member.name : g.group.name}
      fallback={`/groups/${id}?tab=staff`}
      label={busy ? "Saving…" : d ? "Save changes" : "Add to staff"}
      busy={busy}
      error={error}
      onSave={async () => {
        setError(undefined);
        setBusy(true);
        const r = await act("saveStaff", { args: [id, d?.member.id ?? ""], form: { name, job, pay, salary, commission, from } });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        success();
        if (d && router.canGoBack()) router.back();
        else goTo(`/groups/${id}?tab=staff`, `/groups/${id}`);
      }}
    >
      <View style={{ gap: 16 }}>
        <Card style={{ padding: 20, gap: 20 }}>
          <View>
            <Label>Name</Label>
            <Field value={name} onChangeText={setName} maxLength={60} autoFocus={!d} accessibilityLabel="Name" />
          </View>
          <View>
            <Label hint="(optional)">Job</Label>
            <Field value={job} onChangeText={setJob} maxLength={60} placeholder="e.g. Sales, designer, driver" />
          </View>
        </Card>
        <Card style={{ padding: 20, gap: 20 }}>
          <View>
            <Label>How are they paid?</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", margin: -4 }}>
              {PAY_TYPES.map((p) => {
                const on = pay === p.key;
                return (
                  <View key={p.key} style={{ width: "50%", padding: 4 }}>
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        tap();
                        setPay(p.key);
                      }}
                      style={{ flex: 1, justifyContent: "center", minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderColor: on ? t.credit700 : t.slate300, backgroundColor: on ? t.credit50 : t.sheet, paddingHorizontal: 14, paddingVertical: 10 }}
                    >
                      <T size={15} weight="600" color={on ? t.credit800 : t.ink}>
                        {p.label}
                      </T>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <Hint style={{ marginTop: 10 }}>{PAY_TYPES.find((p) => p.key === pay)?.hint}</Hint>
          </View>
          {earnsSalary && (
            <View>
              <Label>Salary a month</Label>
              <Field big prefix={symbol} value={salary} onChangeText={setSalary} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Salary a month" />
            </View>
          )}
          {earnsCommission && (
            <View>
              <Label>Commission on income they bring in</Label>
              <View style={{ width: 128 }}>
                <Field big prefix="%" value={commission} onChangeText={setCommission} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Commission percent" />
              </View>
              {d && <Hint>Counts for income you add from now on.</Hint>}
            </View>
          )}
          {earnsSalary && (
            <View>
              <Label>{d ? "Salary counts from" : "Since when?"}</Label>
              <Select title={d ? "Salary counts from" : "Since when?"} value={from} onChange={setFrom} options={Array.from({ length: 13 }, (_, i) => shiftMonth(thisMonth, -i)).map((m) => ({ value: m, label: monthLabel(m) }))} />
            </View>
          )}
        </Card>
        {!d && (
          <T size={14} color={t.slate500} center>
            They don&apos;t need the app. To let them see their own pay, send them the invite link from Office settings afterwards.
          </T>
        )}
      </View>
    </FormScreen>
  );
}
