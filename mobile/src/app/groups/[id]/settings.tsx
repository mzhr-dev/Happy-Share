import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CURRENCIES } from "@shared/money";
import { ROLES, canActOn, canManage, roleLabel } from "@shared/roles";
import { currencyOptions } from "@/components/currency";
import { Field, Hint, Label, Select, Toggle } from "@/components/form";
import { GROUP_KINDS } from "@shared/group-kinds";
import { KindPicker } from "@/components/kind-card";
import { IconPicker } from "@/components/icon-picker";
import { Sheet, useConfirm } from "@/components/sheet";
import { SettingsSkeleton } from "@/components/skeletons";
import { Avatar, Balance, Button, Card, FormError, GroupTile, HAIR, Icon, ListCard, LoadError, Page, PageHeader, SectionTitle, T } from "@/components/ui";
import { FORM_MAX_AGE, useAct, useApi, type GroupMember, type GroupResponse } from "@/lib/api";
import { success, tap } from "@/lib/haptics";
import { goTo } from "@/lib/nav";
import { useTheme } from "@/lib/theme";

/** Group settings: the group itself, invite link, people and roles, delete (the website's settings page). */
export default function Settings() {
  const { id, delete: del } = useLocalSearchParams<{ id: string; delete?: string }>();
  const q = useApi<GroupResponse>(`/api/v1/groups/${id}?show=30`, { maxAge: FORM_MAX_AGE });
  if (!q.data) return q.error ? <LoadError error={q.error} onRetry={q.reload} /> : <SettingsSkeleton />;
  return <Body id={id} data={q.data} reload={q.reload} jumpToDelete={del === "1"} />;
}

function Body({ id, data, reload, jumpToDelete }: { id: string; data: GroupResponse; reload: () => void; jumpToDelete: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const [deleteY, setDeleteY] = useState(0);
  const { group, me } = data;
  const isAdmin = me.role === "admin";
  const manages = canManage(me.role);
  const canAddPeople = manages || group.membersCanAddPeople;
  const active = data.members.filter((m) => m.active).sort((a, b) => Number(b.id === me.memberId) - Number(a.id === me.memberId));

  useEffect(() => {
    if (jumpToDelete && deleteY) setTimeout(() => scroll.current?.scrollTo({ y: deleteY - 80, animated: true }), 150);
  }, [jumpToDelete, deleteY]);

  return (
    <Page>
      <PageHeader title={group.kind === "office" ? "Office settings" : "Group settings"} subtitle={group.name} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 64, gap: 28, width: "100%", maxWidth: 672, alignSelf: "center" }}>
          <View>
            <SectionTitle style={{ marginBottom: 8 }}>Group</SectionTitle>
            {manages ? (
              <GroupForm id={id} data={data} />
            ) : (
              <Card style={{ padding: 16, gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <GroupTile name={group.name} icon={group.icon} size="sm" />
                  <View>
                    <T size={15} weight="600">
                      {group.name}
                    </T>
                    <T size={14} color={t.slate500}>
                      {CURRENCIES[group.currency]?.label ?? group.currency}
                    </T>
                  </View>
                </View>
                <T size={14} color={t.slate600}>
                  {data.own ? "You see only the expenses, payments and balance that involve you. " : ""}
                  {group.requireApproval ? "Your expenses and payments are sent to an admin or manager for approval." : "Your expenses and payments are added straight away."} Only an admin or manager can change these settings.
                </T>
              </Card>
            )}
          </View>

          {canAddPeople && (
            <View>
              <SectionTitle style={{ marginBottom: 8 }}>Invite people</SectionTitle>
              <InviteBox id={id} url={group.inviteUrl} groupName={group.name} canReset={manages} />
            </View>
          )}

          <View>
            <SectionTitle style={{ marginBottom: 4 }}>{`${group.kind === "office" ? "Roles" : "People"} (${active.length})`}</SectionTitle>
            <T size={14} color={t.slate500} style={{ marginBottom: 8 }}>
              {isAdmin && group.kind === "office" ? "Tap ⋯ next to someone to change their role or remove them. Jobs and pay are under Staff." : isAdmin ? "Tap ⋯ next to someone to change their role, rename or remove them. Managers can run the group with you." : "Admins and managers run the group and approve changes."}
            </T>
            <ListCard>
              {active.map((m) => (
                <MemberRow
                  key={m.id}
                  id={id}
                  m={m}
                  cur={group.currency}
                  isMe={m.id === me.memberId}
                  own={data.own}
                  office={group.kind === "office"}
                  canEdit={m.id === me.memberId || canActOn(me.role, m.role)}
                  canRemove={m.id !== me.memberId && canActOn(me.role, m.role)}
                  canSetRole={isAdmin}
                  reload={reload}
                />
              ))}
            </ListCard>
            {canAddPeople && group.kind !== "office" && <AddMember id={id} reload={reload} />}
          </View>

          {isAdmin && group.kind !== "office" && (
            <View>
              <SectionTitle style={{ marginBottom: 8 }}>Turn into an office</SectionTitle>
              <MakeOffice id={id} name={group.name} />
            </View>
          )}

          {isAdmin && (
            <View onLayout={(e) => setDeleteY(e.nativeEvent.layout.y)}>
              <SectionTitle style={{ marginBottom: 8 }}>Delete group</SectionTitle>
              <DeleteGroup id={id} name={group.name} focus={jumpToDelete} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}

function GroupForm({ id, data }: { id: string; data: GroupResponse }) {
  const t = useTheme();
  const act = useAct();
  const g = data.group;
  const [icon, setIcon] = useState(g.icon);
  const [name, setName] = useState(g.name);
  const [currency, setCurrency] = useState(g.currency);
  const [approval, setApproval] = useState(g.requireApproval);
  const [addPeople, setAddPeople] = useState(g.membersCanAddPeople);
  const [seeAll, setSeeAll] = useState(!!g.membersSeeAll);
  const [kind, setKind] = useState(g.kind ?? "split");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card style={{ padding: 16, gap: 20 }}>
      <View>
        <Label>Icon</Label>
        <IconPicker value={icon} onChange={setIcon} letter={name} />
      </View>
      <View>
        <Label>Group name</Label>
        <Field value={name} onChangeText={setName} maxLength={60} />
      </View>
      <View>
        <Label>Group type</Label>
        {g.kind === "office" ? (
          <View style={{ borderRadius: 16, backgroundColor: t.slate50, paddingHorizontal: 16, paddingVertical: 12 }}>
            <T size={15}>
              🏢 <T size={15} weight="700">Office</T>
              <T size={15} color={t.slate600}>. It keeps its own ledger, so it can&apos;t become another type of group.</T>
            </T>
          </View>
        ) : (
          <KindPicker value={kind} onChange={setKind} kinds={GROUP_KINDS.filter((k) => k.key !== "office")} />
        )}
      </View>
      <View>
        <Label>Currency</Label>
        <Select title="Currency" value={currency} onChange={setCurrency} options={currencyOptions} />
        <Hint>Changing the currency only changes the symbol shown. Amounts are not converted.</Hint>
      </View>
      <View style={{ borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16, gap: 12 }}>
        <Label>Permissions</Label>
        <Toggle value={approval} onChange={setApproval} label="Members' changes need approval" hint="When a member adds, edits or deletes an expense or payment, an admin or manager approves it first." />
        <Toggle value={addPeople} onChange={setAddPeople} label="Members can add and invite people" hint="Turn off so only admins and managers can add people or see the invite link." />
        <Toggle value={seeAll} onChange={setSeeAll} label="Members can see everyone's expenses" hint="Off: members see only what involves them. Admins and managers always see everything. Salaries stay private either way." />
      </View>
      <FormError error={error} />
      {saved && (
        <T size={14} weight="500" color={t.credit700}>
          Saved ✓
        </T>
      )}
      <Button
        label={busy ? "Saving…" : "Save settings"}
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setSaved(false);
          setBusy(true);
          const r = await act("updateGroup", { args: [id], form: { icon, name, currency, kind: g.kind === "office" ? "office" : kind, ...(seeAll ? { membersSeeAll: "on" } : null), ...(approval ? { requireApproval: "on" } : null), ...(addPeople ? { membersCanAddPeople: "on" } : null) } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          success();
          setSaved(true);
        }}
      />
    </Card>
  );
}

/** A one-way change: the group gets a ledger, staff and pay. */
function MakeOffice({ id, name }: { id: string; name: string }) {
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  return (
    <Card style={{ padding: 20, gap: 12 }}>
      <T size={15}>Keep a ledger for {name}: income, daily and repeating expenses, and what each person earns.</T>
      <View style={{ gap: 6 }}>
        {[
          "Everything already here stays. Each person's part of old expenses comes off their pay.",
          "Repeating bills carry on, paid by the office instead of split.",
          "What staff add waits for an admin or manager to approve.",
          "An office can't be changed back into a normal group.",
        ].map((x) => (
          <View key={x} style={{ flexDirection: "row", gap: 8 }}>
            <T size={14} color={t.slate600}>
              •
            </T>
            <T size={14} color={t.slate600} style={{ flex: 1 }}>
              {x}
            </T>
          </View>
        ))}
      </View>
      <Button
        label="🏢 Turn into an office"
        kind="secondary"
        onPress={() =>
          confirm({
            message: `Turn "${name}" into an office? You can't change it back.`,
            confirmLabel: "Turn into an office",
            tone: "normal",
            run: async () => {
              const r = await act("makeOffice", { args: [id] });
              if (r.ok) goTo(r.go, `/groups/${id}`);
              return r;
            },
          })
        }
      />
    </Card>
  );
}

function InviteBox({ id, url, groupName, canReset }: { id: string; url: string; groupName: string; canReset: boolean }) {
  const t = useTheme();
  const act = useAct();
  const confirm = useConfirm();
  const [copied, setCopied] = useState(false);
  const message = `Join our group "${groupName}" on Paynest to track shared expenses: ${url}`;
  return (
    <Card style={{ padding: 16, gap: 12 }}>
      <T size={14} color={t.slate600}>
        Anyone with this link can join the group. When they join, they can pick their name if you already added it.
      </T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, justifyContent: "center", borderRadius: 12, borderWidth: HAIR, borderColor: t.slate300, backgroundColor: t.slate50, paddingHorizontal: 14, minHeight: 44 }}>
          <T size={14} numberOfLines={1} selectable>
            {url}
          </T>
        </View>
        <Button
          label={copied ? "Copied ✓" : "Copy"}
          kind="secondary"
          size="sm"
          full={false}
          onPress={async () => {
            await Clipboard.setStringAsync(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        />
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`)}
        style={({ pressed }) => ({ borderRadius: 999, backgroundColor: "#25D366", paddingVertical: 12, alignItems: "center", opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
      >
        <T size={16} weight="600" color="#fff">
          Share on WhatsApp
        </T>
      </Pressable>
      {canReset && (
        <Pressable
          onPress={() => confirm({ message: "Make a new link? The old link will stop working.", confirmLabel: "Make new link", tone: "normal", run: () => act("resetInviteLink", { args: [id] }) })}
          style={{ alignSelf: "center", paddingVertical: 8 }}
        >
          <T size={12} weight="500" color={t.slate500} style={{ textDecorationLine: "underline" }}>
            Reset link (if it was shared with the wrong people)
          </T>
        </Pressable>
      )}
    </Card>
  );
}

function RoleChip({ role }: { role: string }) {
  const t = useTheme();
  const [bg, fg] = role === "admin" ? [t.credit100, t.credit800] : [t.sky100, t.sky800];
  return (
    <View style={{ borderRadius: 999, backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 1 }}>
      <T size={11} weight="600" color={fg} ls={0}>
        {roleLabel(role)}
      </T>
    </View>
  );
}

function MemberRow(p: { own?: boolean; office?: boolean; id: string; m: GroupMember; cur: string; isMe: boolean; canEdit: boolean; canRemove: boolean; canSetRole: boolean; reload: () => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const { m } = p;
  const can = p.canEdit || p.canRemove || p.canSetRole;
  const status = m.joined ? "Joined" : "Not joined yet";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
      <Avatar name={m.name} id={m.id} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={15} weight="500" numberOfLines={1}>
          {m.name}
          {p.isMe ? <T size={15} color={t.slate400}> (you)</T> : null}
        </T>
        <View style={{ marginTop: 2, flexDirection: "row", alignItems: "center", gap: 6 }}>
          {m.role !== "member" && <RoleChip role={m.role} />}
          <T size={13} color={t.slate500} numberOfLines={1}>
            {status}
          </T>
        </View>
      </View>
      {!p.office && (!p.own || p.isMe) && <Balance amount={m.balance} currency={p.cur} size={14} />}
      {can && (
        <Pressable
          accessibilityLabel={`Manage ${m.name}`}
          onPress={() => {
            tap();
            setOpen(true);
          }}
          style={({ pressed }) => ({ marginRight: -8, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.slate100 : "transparent" })}
        >
          <Icon name="more" size={20} color={t.slate500} />
        </Pressable>
      )}
      {can && <MemberSheet {...p} open={open} onClose={() => (setOpen(false), p.reload())} status={status} />}
    </View>
  );
}

/** Bottom sheet with everything you can do to one person: role, name, remove. */
function MemberSheet({ id, m, isMe, canEdit, canRemove, canSetRole, open, onClose, status }: { id: string; m: GroupMember; isMe: boolean; canEdit: boolean; canRemove: boolean; canSetRole: boolean; open: boolean; onClose: () => void; status: string }) {
  const t = useTheme();
  const act = useAct();
  const [role, setRole] = useState(m.role);
  const [roleError, setRoleError] = useState("");
  const [rolePending, setRolePending] = useState(false);
  const [name, setName] = useState(m.name);
  const [nameError, setNameError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removing, setRemoving] = useState(false);

  async function pickRole(next: string) {
    if (next === role || rolePending) return;
    const before = role;
    setRole(next);
    setRoleError("");
    setRolePending(true);
    const r = await act("setRole", { args: [id, m.id, next] });
    setRolePending(false);
    if (!r.ok) {
      setRole(before);
      setRoleError(r.error ?? "");
    } else tap();
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        setConfirmRemove(false);
        setSaved(false);
        onClose();
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar name={m.name} id={m.id} size="lg" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={18} weight="600" numberOfLines={1}>
            {m.name}
            {isMe ? <T size={18} color={t.slate400}> (you)</T> : null}
          </T>
          <T size={14} color={t.slate500}>
            {status}
          </T>
        </View>
      </View>

      {canSetRole && (
        <View style={{ marginTop: 24 }}>
          <T size={14} weight="600" color={t.slate500} style={{ marginBottom: 8 }}>
            Role
          </T>
          <View style={{ gap: 8 }}>
            {[...ROLES].reverse().map((r) => {
              const locked = r.key === "admin" && !m.joined;
              const on = role === r.key;
              return (
                <Pressable
                  key={r.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: locked }}
                  disabled={locked || rolePending}
                  onPress={() => pickRole(r.key)}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: HAIR, borderColor: on ? t.credit600 : t.rule, backgroundColor: on ? t.credit50 : pressed ? t.slate50 : t.sheet, paddingHorizontal: 16, paddingVertical: 12, opacity: locked ? 0.5 : 1 })}
                >
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="600">
                      {r.label}
                    </T>
                    <T size={13} color={t.slate500} lh={1.35}>
                      {locked ? "Available once they join with the invite link" : r.hint}
                    </T>
                  </View>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? t.credit700 : t.slate300, backgroundColor: on ? t.credit700 : "transparent", alignItems: "center", justifyContent: "center" }}>
                    {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {!m.joined && role === "manager" && (
            <T size={13} color={t.slate500} style={{ marginTop: 8 }}>
              They become a manager as soon as they join.
            </T>
          )}
          <FormError error={roleError} style={{ marginTop: 8 }} />
        </View>
      )}

      {canEdit && (
        <View style={{ marginTop: 24 }}>
          <T size={14} weight="600" color={t.slate500} style={{ marginBottom: 8 }}>
            Name
          </T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Field
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  setSaved(false);
                }}
                maxLength={60}
              />
            </View>
            <Button
              label={saving ? "Saving…" : saved ? "Saved ✓" : "Save"}
              kind="secondary"
              full={false}
              disabled={saving}
              onPress={async () => {
                setNameError(undefined);
                setSaving(true);
                const r = await act("renameMember", { args: [id, m.id], form: { name } });
                setSaving(false);
                if (!r.ok) return setNameError(r.error);
                tap();
                setSaved(true);
              }}
            />
          </View>
          <FormError error={nameError} style={{ marginTop: 8 }} />
        </View>
      )}

      {canRemove && (
        <View style={{ marginTop: 24, borderTopWidth: HAIR, borderTopColor: t.rule, paddingTop: 16 }}>
          {confirmRemove ? (
            <View>
              <T size={15} weight="500">
                Remove {m.name} from the group?
              </T>
              <T size={13} color={t.slate500} style={{ marginTop: 4 }}>
                Their past expenses stay so balances remain correct.
              </T>
              <FormError error={removeError} style={{ marginTop: 8 }} />
              <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button label="Keep" kind="secondary" onPress={() => setConfirmRemove(false)} disabled={removing} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label={removing ? "Removing…" : "Remove"}
                    kind="dangerSolid"
                    disabled={removing}
                    onPress={async () => {
                      tap(true);
                      setRemoving(true);
                      const r = await act("removeMember", { args: [id, m.id] });
                      setRemoving(false);
                      if (!r.ok) setRemoveError(r.error ?? "");
                      else onClose();
                    }}
                  />
                </View>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => {
                setRemoveError("");
                setConfirmRemove(true);
              }}
              style={({ pressed }) => ({ borderRadius: 12, paddingVertical: 12, alignItems: "center", backgroundColor: pressed ? t.debit50 : "transparent" })}
            >
              <T size={15} weight="600" color={t.debit700}>
                Remove from group
              </T>
            </Pressable>
          )}
        </View>
      )}

      <View style={{ marginTop: 16 }}>
        <Button label="Done" onPress={onClose} />
      </View>
    </Sheet>
  );
}

function AddMember({ id, reload }: { id: string; reload: () => void }) {
  const act = useAct();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setError(undefined);
    setBusy(true);
    const r = await act("addMember", { args: [id], form: { name } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    tap();
    setName("");
    reload();
  };
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field value={name} onChangeText={setName} placeholder="Add a person by name" maxLength={60} returnKeyType="done" onSubmitEditing={add} accessibilityLabel="New person's name" />
        </View>
        <Button label={busy ? "Adding…" : "Add"} full={false} disabled={busy} onPress={add} />
      </View>
      <FormError error={error} />
    </View>
  );
}

function DeleteGroup({ id, name, focus }: { id: string; name: string; focus: boolean }) {
  const t = useTheme();
  const act = useAct();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Card style={{ padding: 20, gap: 12, borderColor: t.debit200 }}>
      <T size={14} color={t.slate600}>
        Deletes the group for everyone, with all its expenses, payments and repeating bills. This can&apos;t be undone.
      </T>
      <View>
        <Label>{`Type “${name}” to confirm`}</Label>
        <Field value={typed} onChangeText={setTyped} autoComplete="off" autoCorrect={false} autoFocus={focus} />
      </View>
      <FormError error={error} />
      <Button
        label={busy ? "Deleting…" : "Delete group"}
        kind="danger"
        disabled={busy}
        onPress={async () => {
          setError(undefined);
          setBusy(true);
          const r = await act("deleteGroup", { args: [id], form: { confirm: typed } });
          setBusy(false);
          if (!r.ok) return setError(r.error);
          goTo(r.go, "/groups");
        }}
      />
    </Card>
  );
}
