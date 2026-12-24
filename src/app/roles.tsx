import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotAllowed } from '../components/FormFields';
import { Icon } from '../components/Icon';
import { RemoteState } from '../components/RemoteState';
import { HeaderIconButton, ScreenHeader } from '../components/ScreenHeader';
import { ListRowsSkeleton } from '../components/Skeleton';
import { EmptyState, PressableScale } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { canManageContent, isProtectedRole, useMembers, useRoles } from '../data/remote';
import { colors, radius, shadow, tints } from '../theme';

const key = (name: string) => name.trim().toUpperCase();

/** Lists every member role with how many members hold it. Admin / President only. */
export default function RolesScreen() {
  const profile = useProfile();
  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can manage roles." />;
  return <RolesList />;
}

function RolesList() {
  const insets = useSafeAreaInsets();
  const { data: roles = [], loading, error, reload } = useRoles();
  const { data: members } = useMembers();

  // Members store the role name, so count by name (case-insensitive) as the Committee screen groups them.
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const m of members ?? []) {
      const k = key(m.roleName || '');
      if (k) c.set(k, (c.get(k) ?? 0) + 1);
    }
    return c;
  }, [members]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Roles"
        subtitle="Positions members can hold"
        leading="back"
        right={<HeaderIconButton icon="plus" label="Add role" onPress={() => router.push('/role-form')} />}
      />
      <FlatList
        data={roles}
        keyExtractor={(r) => r.id ?? r.roleName}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={loading && roles.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        ListHeaderComponent={roles.length ? <Text style={styles.hint}>Tap a role to rename it or change its description.</Text> : undefined}
        renderItem={({ item }) => {
          const n = counts.get(key(item.roleName)) ?? 0;
          const locked = isProtectedRole(item.roleName);
          return (
            <PressableScale
              onPress={() => router.push({ pathname: '/role-form', params: { id: item.id } })}
              disabled={!item.id}
              scaleTo={0.98}
              style={styles.row}
              accessibilityLabel={`${item.roleName}, ${n} ${n === 1 ? 'member' : 'members'}. Edit role`}
            >
              <View style={[styles.icon, { backgroundColor: locked ? tints.orange.bg : tints.violet.bg }]}>
                <Icon name={locked ? 'shield-crown' : 'shield-account'} size={20} color={locked ? tints.orange.fg : tints.violet.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>{item.roleName}</Text>
                <Text style={styles.meta} numberOfLines={2}>{item.roleDesc?.trim() || (locked ? 'Can manage events, sevas, members and roles' : 'No description')}</Text>
              </View>
              <View style={styles.count}>
                <Icon name="account-multiple" size={13} color={colors.brown} />
                <Text style={styles.countText}>{n}</Text>
              </View>
              <Icon name="chevron-right" size={20} color={colors.faint} />
            </PressableScale>
          );
        }}
        ListEmptyComponent={
          <RemoteState
            loading={loading && roles.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<ListRowsSkeleton count={5} />}
            empty={<EmptyState icon="shield-account-outline" title="No roles yet" message="Tap + to add the first role." actionLabel="Add role" onAction={() => router.push('/role-form')} />}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, color: colors.muted, marginBottom: 2, marginLeft: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: colors.white, borderRadius: radius.lg, ...shadow(1) },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.creamDeep, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4 },
  countText: { fontSize: 12, fontWeight: '700', color: colors.brown },
});
