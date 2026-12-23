import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { Icon } from '../../components/Icon';
import { MemberCard } from '../../components/MemberCard';
import { RemoteState } from '../../components/RemoteState';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Chip, ChipRow, EmptyState } from '../../components/ui';
import { isCommitteeMember, roleRank, useMembers } from '../../data/remote';
import { colors, radius, shadow } from '../../theme';

export default function CommitteeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, loading, error, reload } = useMembers();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const cardW = (width - 16 * 2 - 12) / 2;

  const members = useMemo(() => (data ?? []).filter(isCommitteeMember), [data]);
  const roles = useMemo(
    () => [...new Set(members.map((m) => m.roleName.trim()))].sort((a, b) => roleRank(a) - roleRank(b) || a.localeCompare(b)),
    [members],
  );

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = members.filter(
      (m) =>
        (!role || m.roleName.trim() === role) &&
        (!needle ||
          m.fullname.toLowerCase().includes(needle) ||
          m.roleName.toLowerCase().includes(needle) ||
          m.mobileNo.includes(needle)),
    );
    return roles
      .map((r) => ({ role: r, members: filtered.filter((m) => m.roleName.trim() === r).sort((a, b) => a.fullname.localeCompare(b.fullname)) }))
      .filter((g) => g.members.length);
  }, [members, roles, q, role]);

  const thisYear = new Date().getFullYear();
  const stats = [
    { icon: 'account-multiple' as const, value: members.length, label: 'Members' },
    { icon: 'shield-account' as const, value: roles.length, label: 'Roles' },
    { icon: 'calendar-range' as const, value: members.filter((m) => new Date(m.joiningDate).getFullYear() === thisYear).length, label: `Joined ${thisYear}` },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Committee" subtitle="Mandir Seva — Office Bearers" leading="account-tie">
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
        refreshControl={<RefreshControl refreshing={loading && members.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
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

        {groups.length === 0 ? (
          <RemoteState
            loading={loading && members.length === 0}
            error={error}
            onRetry={reload}
            empty={
              members.length === 0 ? (
                <EmptyState icon="account-search-outline" title="No office bearers yet" message="Committee members added by the temple office will appear here." />
              ) : (
                <EmptyState icon="account-search-outline" title="No members found" message="Try a different name, or clear the role filter." actionLabel="Clear filters" onAction={() => { setQ(''); setRole(null); }} />
              )
            }
          />
        ) : (
          groups.map((g) => (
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
                {g.members.map((m) => <MemberCard key={m.id} m={m} width={cardW} />)}
              </View>
            </View>
          ))
        )}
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
});
