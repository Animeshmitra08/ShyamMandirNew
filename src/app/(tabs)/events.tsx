import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '../../components/EventCard';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { HeaderIconButton, ScreenHeader } from '../../components/ScreenHeader';
import { RemoteState } from '../../components/RemoteState';
import { EventListSkeleton } from '../../components/Skeleton';
import { EmptyState, HeaderBadge, PillTabs } from '../../components/ui';
import { canManageContent, useEvents } from '../../data/remote';
import { useProfile } from '../../context/AuthContext';
import { useNow } from '../../hooks/useNow';
import { useStore } from '../../store';
import { colors } from '../../theme';
import { todaysEvents, upcomingEvents } from '../../utils/temple';

type Tab = 'upcoming' | 'today';

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const rsvps = useStore((s) => s.rsvps);
  const { data: events = [], loading, error, reload } = useEvents();
  const [tab, setTab] = useState<Tab>('upcoming');
  const canAdd = canManageContent(useProfile()?.role);
  const list = useMemo(() => (tab === 'upcoming' ? upcomingEvents(events, now) : todaysEvents(events, now)), [events, tab, now]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Spiritual Gatherings" subtitle="Connect through sacred events" leading="calendar-star" right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {canAdd ? <HeaderIconButton icon="plus" label="Add event" onPress={() => router.push('/add-event')} /> : null}
            <HeaderBadge icon="calendar-check" value={list.length} />
          </View>
        }>
        <PillTabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'upcoming', label: 'Upcoming', icon: 'calendar-month' },
            { key: 'today', label: 'Today’s Events', icon: 'calendar-today' },
          ]}
        />
      </ScreenHeader>
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        refreshControl={<RefreshControl refreshing={loading && events.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        renderItem={({ item }) => <EventRow e={item} attending={rsvps.includes(item.id)} />}
        ListEmptyComponent={
          <RemoteState
            loading={loading && events.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<EventListSkeleton />}
            empty={
              <EmptyState
                icon="calendar-blank-outline"
                title={tab === 'today' ? 'No events today' : 'No upcoming events'}
                message="Check back soon for new gatherings and celebrations."
                actionLabel={tab === 'today' ? 'See upcoming events' : undefined}
                onAction={() => setTab('upcoming')}
              />
            }
          />
        }
      />
    </View>
  );
}
