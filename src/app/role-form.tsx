import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormBar, FormError, NotAllowed, TextField } from '../components/FormFields';
import { Icon } from '../components/Icon';
import { FormSkeleton, ListRowsSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { Avatar } from '../components/ui';
import { useAuth, useProfile } from '../context/AuthContext';
import { canManageContent, isProtectedRole, reloadMembers, reloadRoles, useMembers, useRoles } from '../data/remote';
import { RoleMasterApi } from '../Services/Api';
import { colors, radius, shadow } from '../theme';
import type { Role } from '../types/RoleMasterTypes';
import { apiErrorMessage } from '../utils/apiFormat';

const key = (name?: string) => (name ?? '').trim().toUpperCase();

/** Add a role (no `id` param) or edit one (`/role-form?id=<guid>`). Admin / President only. */
export default function RoleFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const profile = useProfile();
  const { data: roles, loading, error, reload } = useRoles();

  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can add or edit roles." />;

  // Wait for the role list: it's needed to find the role being edited and to stop duplicate names.
  if (!roles) {
    if (error) {
      return (
        <View style={styles.center}>
          <Text style={styles.centerText}>{error}</Text>
          <Pressable onPress={reload} hitSlop={10}>
            <Text style={styles.link}>Retry</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <FormBar title={id ? 'Edit role' : 'Add role'} saving={false} disabled onSave={() => {}} />
        <FormSkeleton groups={[2]} />
      </View>
    );
  }

  if (!id) return <RoleForm roles={roles} />;
  const existing = roles.find((r) => r.id === id);
  if (!existing) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerText}>{loading ? 'Loading…' : 'This role could not be found.'}</Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.link}>Go back</Text>
        </Pressable>
      </View>
    );
  }
  return <RoleForm roles={roles} existing={existing} />;
}

function RoleForm({ roles, existing }: { roles: Role[]; existing?: Role }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: members } = useMembers();
  const isEdit = !!existing;
  // ADMIN and PRESIDENT grant permissions by name, so renaming them would lock everyone out.
  const nameLocked = isProtectedRole(existing?.roleName);

  const [name, setName] = useState(existing?.roleName ?? '');
  const [desc, setDesc] = useState(existing?.roleDesc ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const renamed = isEdit && key(name) !== key(existing.roleName);
  // Members store the role name, so match on it (case-insensitive) the way the Committee screen groups them.
  const counts = new Map<string, number>();
  for (const m of members ?? []) {
    const k = key(m.roleName);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const roleMembers = isEdit
    ? (members ?? []).filter((m) => key(m.roleName) === key(existing.roleName)).sort((a, b) => (a.fullname ?? '').localeCompare(b.fullname ?? ''))
    : [];
  const holders = roleMembers.length;
  const typed = key(name);

  const save = async () => {
    if (saving) return;
    const roleName = name.trim().replace(/\s+/g, ' ');
    if (roleName.length < 2) return setError('Enter a role name of at least 2 characters.');
    if (roles.some((r) => r.id !== existing?.id && key(r.roleName) === key(roleName))) {
      return setError(`A role called “${roleName}” already exists.`);
    }
    if (!isEdit && isProtectedRole(roleName)) return setError(`“${roleName}” is a built-in role and already exists.`);
    if (renamed && isProtectedRole(roleName)) return setError(`“${roleName}” is reserved for the built-in role.`);

    setError(null);
    setSaving(true);
    try {
      const by = user?.fullname || user?.username || '';
      const now = new Date().toISOString();
      if (existing) {
        await RoleMasterApi.post({ ...existing, roleName, roleDesc: desc.trim(), updatedBy: by, updatedOn: now });
      } else {
        await RoleMasterApi.post({ roleName, roleDesc: desc.trim(), createdBy: by, createdOn: now, updatedBy: by, updatedOn: now, status: 0 });
      }
      await reloadRoles();
      // If the server re-labels members on rename, show it on the Committee screen straight away.
      if (renamed) reloadMembers().catch(() => {});
      toast(isEdit ? 'Role updated' : 'Role added', 'shield-check');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the role. Check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FormBar title={isEdit ? 'Edit role' : 'Add role'} saving={saving} onSave={save} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <FormError message={error} />
        <TextField
          label="Role name"
          value={name}
          onChangeText={(v) => { setError(null); setName(v); }}
          editable={!nameLocked}
          maxLength={30}
          autoCapitalize="characters"
          placeholder="e.g. TREASURER"
          hint={
            nameLocked
              ? 'This built-in role controls who can manage the app, so its name can’t be changed.'
              : renamed && holders > 0
                ? `${holders} ${holders === 1 ? 'member has' : 'members have'} this role. They may keep showing “${existing!.roleName.trim()}” until their profile is edited and saved.`
                : 'Shown on member cards and used to group the Committee list.'
          }
        />
        <TextField label="Description (optional)" value={desc} onChangeText={setDesc} maxLength={200} multiline placeholder="What this role is responsible for…" />

        <Text style={styles.group}>Existing roles · {roles.length}</Text>
        <View style={styles.pills}>
          {roles.map((r) => {
            const current = r.id === existing?.id;
            const clash = !current && !!typed && key(r.roleName) === typed;
            return (
              <View key={r.id ?? r.roleName} style={[styles.pill, current && styles.pillCurrent, clash && styles.pillClash]}>
                {isProtectedRole(r.roleName) ? <Icon name="shield-crown" size={13} color={clash ? colors.red : current ? colors.white : colors.brownInk} /> : null}
                <Text style={[styles.pillText, current && { color: colors.white }, clash && { color: colors.red }]}>{r.roleName.trim()}</Text>
                <Text style={[styles.pillCount, current && { color: 'rgba(255,255,255,0.85)' }, clash && { color: colors.red }]}>{counts.get(key(r.roleName)) ?? 0}</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.note}>The number on each role is how many members hold it.</Text>

        {isEdit ? (
          <>
            <Text style={styles.group}>Members with this role · {holders}</Text>
            {!members ? (
              <ListRowsSkeleton count={3} />
            ) : holders === 0 ? (
              <Text style={styles.note}>No members hold this role yet. Assign it from a member’s Edit screen.</Text>
            ) : (
              <View style={styles.card}>
                {roleMembers.map((m, i) => (
                  <Pressable
                    key={m.id}
                    onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })}
                    android_ripple={{ color: colors.line }}
                    style={[styles.memberRow, i < holders - 1 && styles.divider]}
                    accessibilityRole="button"
                    accessibilityLabel={`${m.fullname}. Open profile`}
                  >
                    <Avatar name={m.fullname || m.username || '?'} uri={m.images || undefined} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName} numberOfLines={1}>{m.fullname || m.username}</Text>
                      <Text style={styles.memberMeta} numberOfLines={1}>{m.mobileNo || '—'}</Text>
                    </View>
                    <Icon name="chevron-right" size={20} color={colors.faint} />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12.5, color: colors.muted, marginTop: 8, marginLeft: 2 },
  group: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 18, marginBottom: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8D9CA', backgroundColor: colors.white },
  pillCurrent: { backgroundColor: colors.saffron, borderColor: colors.saffron },
  pillClash: { backgroundColor: '#FDE8E4', borderColor: colors.red },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.inkSoft },
  pillCount: { fontSize: 12, fontWeight: '700', color: colors.muted },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow(1) },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1' },
  memberName: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  memberMeta: { fontSize: 12, color: colors.muted, marginTop: 1 },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.bg },
  centerText: { color: colors.inkSoft, fontSize: 14, textAlign: 'center' },
});
