import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnnouncementCard } from '../components/AnnouncementCard';
import { RemoteState } from '../components/RemoteState';
import { HeaderIconButton, ScreenHeader } from '../components/ScreenHeader';
import { ListRowsSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { useAnnouncements } from '../data/announcements';
import { canManageContent } from '../data/remote';
import { colors } from '../theme';

/** Every announcement, important ones first. Everyone can read; the Admin / President can add and edit. */
export default function AnnouncementsScreen() {
  const insets = useSafeAreaInsets();
  const canEdit = canManageContent(useProfile()?.role);
  const { announcements, loading, error, reload } = useAnnouncements();
  const add = () => router.push('/announcement-form');

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Announcements"
        subtitle="News from the temple"
        leading="back"
        right={canEdit ? <HeaderIconButton icon="plus" label="New announcement" onPress={add} /> : undefined}
      />
      <FlatList
        data={announcements}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={loading && announcements.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        ListHeaderComponent={canEdit && announcements.length ? <Text style={styles.hint}>Tap an announcement to edit or delete it.</Text> : undefined}
        renderItem={({ item }) => (
          <AnnouncementCard
            a={item}
            onPress={canEdit ? () => router.push({ pathname: '/announcement-form', params: { id: item.id } }) : undefined}
            actionHint={canEdit ? 'Edit' : undefined}
          />
        )}
        ListEmptyComponent={
          <RemoteState
            loading={loading && announcements.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<ListRowsSkeleton count={4} />}
            empty={
              <EmptyState
                icon="bullhorn-outline"
                title="No announcements yet"
                message={canEdit ? 'Tap + to post the first announcement.' : 'Temple news will appear here.'}
                actionLabel={canEdit ? 'New announcement' : undefined}
                onAction={canEdit ? add : undefined}
              />
            }
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, color: colors.muted, marginBottom: 2, marginLeft: 2 },
});
