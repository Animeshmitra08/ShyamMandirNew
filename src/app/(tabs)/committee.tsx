import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { Icon } from '../../components/Icon';
import { MemberCard } from '../../components/MemberCard';
import { RemoteState } from '../../components/RemoteState';
import { MemberGridSkeleton } from '../../components/Skeleton';
import { HeaderIconButton, ScreenHeader } from '../../components/ScreenHeader';
import { Chip, ChipRow, EmptyState } from '../../components/ui';
import { useProfile } from '../../context/AuthContext';
import { canManageContent, roleRank, useMembers } from '../../data/remote';
import type { Member } from '../../types/Login';
import { colors, radius, shadow } from '../../theme';

/** Members without a role are listed under "Member". */
const roleOf = (m: Member) => m.roleName?.trim() || 'Member';

/** Members drawn per page; more appear on scrolling near the end or tapping "Show more". */
const PAGE = 20;

export default function CommitteeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, loading, error, reload, stale } = useMembers();
  const [q, setQuery] = useState('');
  const [role, setRoleFilter] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  // A new search or filter starts again from the first page.
  const setQ = (v: string) => { setQuery(v); setLimit(PAGE); };
  const setRole = (r: string | null) => { setRoleFilter(r); setLimit(PAGE); };
  const cardW = (width - 16 * 2 - 12) / 2;

  const canManage = canManageContent(useProfile()?.role);
  const members = useMemo(() => data ?? [], [data]);
  const roles = useMemo(
    () => [...new Set(members.map(roleOf))].sort((a, b) => roleRank(a) - roleRank(b) || a.localeCompare(b)),
    [members],
  );

  const { ordered, groups } = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = members.filter(
      (m) =>
        (!role || roleOf(m) === role) &&
        (!needle ||
          (m.fullname ?? '').toLowerCase().includes(needle) ||
          roleOf(m).toLowerCase().includes(needle) ||
          (m.mobileNo ?? '').includes(needle)),
    );
    // Role order first, then name — the same order the cards appear in.
    const byRole = roles
      .map((r) => ({ role: r, members: filtered.filter((m) => roleOf(m) === r).sort((a, b) => (a.fullname ?? '').localeCompare(b.fullname ?? '')) }))
      .filter((g) => g.members.length);
    return { ordered: byRole.flatMap((g) => g.members), groups: byRole };
  }, [members, roles, q, role]);

  // Draw the list a page at a time so the screen opens fast even with hundreds of members.
  const shownIds = useMemo(() => new Set(ordered.slice(0, limit).map((m) => m.id)), [ordered, limit]);
  const visibleGroups = groups
    .map((g) => ({ ...g, shown: g.members.filter((m) => shownIds.has(m.id)) }))
    .filter((g) => g.shown.length);
  const remaining = Math.max(0, ordered.length - limit);
  const showMore = () => setLimit((l) => l + PAGE);
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    if (remaining > 0 && layoutMeasurement.height + contentOffset.y >= contentSize.height - 400) showMore();
  };

  const thisYear = new Date().getFullYear();
  const stats = [
    { icon: 'account-multiple' as const, value: members.length, label: 'Members' },
    { icon: 'shield-account' as const, value: roles.length, label: 'Roles' },
    { icon: 'calendar-range' as const, value: members.filter((m) => new Date(m.joiningDate).getFullYear() === thisYear).length, label: `Joined ${thisYear}` },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Committee"
        subtitle="All members & office bearers"
        leading="account-tie"
        right={canManage ? <HeaderIconButton icon="account-plus" label="Add member" onPress={() => router.push('/member-form')} /> : undefined}
      >
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <Icon name={s.icon} size={16} color="rgba(255,255,255,0.9)" />
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      </ScreenHeader>

      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onScrollEndDrag={onScrollEnd}
        onMomentumScrollEnd={onScrollEnd}
        refreshControl={<RefreshControl refreshing={loading && members.length > 0 && !stale} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
      >
        <View style={styles.search}>
          <Icon name="magnify" size={20} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search by name, role or mobile…" placeholderTextColor={colors.faint} style={styles.searchInput} returnKeyType="search" />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search">
              <Icon name="close-circle" size={18} color={colors.faint} />
            </Pressable>
          ) : null}
        </View>

        {roles.length > 1 ? (
          <>
            <Text style={styles.filterLabel}>Role</Text>
            <ChipRow>
              <Chip label="All roles" icon="shield-account" selected={!role} onPress={() => setRole(null)} />
              {roles.map((r) => <Chip key={r} label={r} icon="shield-account" selected={role === r} onPress={() => setRole(r)} />)}
            </ChipRow>
          </>
        ) : null}

        {stale && loading ? (
          <View style={styles.updating}>
            <ActivityIndicator size="small" color={colors.saffron} />
            <Text style={styles.updatingText}>Showing saved list · checking for updates…</Text>
          </View>
        ) : null}

        {groups.length === 0 ? (
          <RemoteState
            loading={loading && members.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<MemberGridSkeleton cardWidth={cardW} />}
            empty={
              members.length === 0 ? (
                <EmptyState icon="account-search-outline" title="No members yet" message={canManage ? "Tap + to add the first member." : "Members added by the temple office will appear here."} />
              ) : (
                <EmptyState icon="account-search-outline" title="No members found" message="Try a different name, or clear the role filter." actionLabel="Clear filters" onAction={() => { setQ(''); setRole(null); }} />
              )
            }
          />
        ) : (
          visibleGroups.map((g) => (
            <View key={g.role} style={{ paddingHorizontal: 16, marginTop: 22 }}>
              <View style={styles.termRow}>
                <Icon name="shield-account" size={16} color={colors.brownInk} />
                <Text style={styles.termTitle}>{g.role}</Text>
                <View style={styles.line} />
                <View style={styles.count}>
                  <Text style={styles.countText}>{g.members.length}</Text>
                </View>
              </View>
              <View style={styles.grid}>
                {g.shown.map((m) => <MemberCard key={m.id} m={m} width={cardW} />)}
              </View>
            </View>
          ))
        )}

        {remaining > 0 ? (
          <View style={styles.more}>
            <Text style={styles.moreCount}>Showing {ordered.length - remaining} of {ordered.length}</Text>
            <Pressable onPress={showMore} style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.8 }]} accessibilityRole="button">
              <Text style={styles.moreText}>Show {Math.min(PAGE, remaining)} more</Text>
              <Icon name="chevron-down" size={18} color={colors.saffron} />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  statValue: { color: '#fff', fontSize: 19, fontWeight: '700', marginTop: 2 },
  statLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 16, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 14, height: 50, borderWidth: 1, borderColor: '#EFE2D5', ...shadow(1) },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, height: '100%' },
  filterLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, marginLeft: 18, marginTop: 16, marginBottom: 8, textTransform: 'uppercase' },
  termRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  termTitle: { fontSize: 14, fontWeight: '700', color: colors.brownInk },
  line: { flex: 1, height: 1, backgroundColor: '#EADBCB' },
  count: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.creamDeep, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countText: { fontSize: 12, fontWeight: '700', color: colors.brown },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  updating: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 14 },
  updatingText: { fontSize: 12.5, color: colors.muted },
  more: { alignItems: 'center', marginTop: 24, gap: 10 },
  moreCount: { fontSize: 12.5, color: colors.muted },
  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.saffron, backgroundColor: colors.white },
  moreText: { fontSize: 14, fontWeight: '700', color: colors.saffron },
});
