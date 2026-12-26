import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotAllowed } from '../components/FormFields';
import { Icon } from '../components/Icon';
import { RemoteState } from '../components/RemoteState';
import { ScreenHeader } from '../components/ScreenHeader';
import { ListRowsSkeleton } from '../components/Skeleton';
import { Avatar, EmptyState, PressableScale } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { canManageContent, useMemberRequests } from '../data/remote';
import { colors, radius, shadow } from '../theme';
import { timeAgo } from '../utils/format';

/** Self-registered members waiting for approval. Admin / President only. */
export default function MemberRequestsScreen() {
  const profile = useProfile();
  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can review membership requests." />;
  return <RequestList />;
}

function RequestList() {
  const insets = useSafeAreaInsets();
  const { data: requests = [], loading, error, reload } = useMemberRequests();

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Member Requests"
        subtitle={requests.length ? `${requests.length} waiting for approval` : 'New membership sign-ups'}
        leading="back"
      />
      <FlatList
        data={requests}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={loading && requests.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        ListHeaderComponent={requests.length ? <Text style={styles.hint}>Tap a request to review it, choose a role and approve.</Text> : undefined}
        renderItem={({ item: m }) => {
          const when = new Date(m.createdOn).getTime();
          return (
            <PressableScale
              onPress={() => router.push({ pathname: '/member-request', params: { id: m.id } })}
              scaleTo={0.98}
              style={styles.card}
              accessibilityLabel={`Request from ${m.fullname}. Review`}
            >
              <View style={styles.row}>
                <Avatar name={m.fullname || m.username || '?'} uri={m.images || undefined} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{m.fullname || m.username}</Text>
                  <Text style={styles.meta} numberOfLines={1}>@{m.username}{when ? ` · ${timeAgo(when)}` : ''}</Text>
                </View>
                <View style={styles.pending}>
                  <Icon name="clock-outline" size={12} color={colors.brown} />
                  <Text style={styles.pendingText}>Pending</Text>
                </View>
              </View>
              <View style={styles.details}>
                <Detail icon="phone-outline" text={m.mobileNo} />
                {m.address ? <Detail icon="map-marker-outline" text={m.address} /> : null}
              </View>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewText}>Review request</Text>
                <Icon name="chevron-right" size={18} color={colors.ember} />
              </View>
            </PressableScale>
          );
        }}
        ListEmptyComponent={
          <RemoteState
            loading={loading && requests.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<ListRowsSkeleton count={4} />}
            empty={<EmptyState icon="account-check-outline" title="No pending requests" message="New membership sign-ups will appear here for approval." />}
          />
        }
      />
    </View>
  );
}

function Detail({ icon, text }: { icon: 'phone-outline' | 'map-marker-outline'; text?: string }) {
  return (
    <View style={styles.detail}>
      <Icon name={icon} size={14} color={colors.muted} />
      <Text style={styles.detailText} numberOfLines={1}>{text || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, color: colors.muted, marginBottom: 2, marginLeft: 2 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, ...shadow(1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 15.5, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.saffronSoft, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
  pendingText: { fontSize: 11.5, fontWeight: '700', color: colors.brown },
  details: { gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E9DDD1' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { flex: 1, fontSize: 13, color: colors.inkSoft },
  reviewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2, marginTop: 10 },
  reviewText: { fontSize: 13, fontWeight: '700', color: colors.ember },
});
