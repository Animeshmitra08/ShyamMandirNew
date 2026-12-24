import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DonateSheet, type DonateIntent } from '../../components/DonateSheet';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { HeaderIconButton, ScreenHeader } from '../../components/ScreenHeader';
import { SevaCard } from '../../components/SevaCard';
import { RemoteState } from '../../components/RemoteState';
import { SevaGridSkeleton } from '../../components/Skeleton';
import { EmptyState, HeaderBadge, PillTabs } from '../../components/ui';
import { canManageContent, useSevas } from '../../data/remote';
import { useProfile } from '../../context/AuthContext';
import { colors } from '../../theme';

type Tab = 'nitya' | 'arjita';

export default function SevaScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('nitya');
  const [intent, setIntent] = useState<DonateIntent | null>(null);
  const canAdd = canManageContent(useProfile()?.role);
  const { data: sevas = [], loading, error, reload } = useSevas();
  const list = sevas.filter((s) => s.category === tab);
  const cardW = (width - 16 * 2 - 12) / 2;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Divine Seva" subtitle="Participate in sacred rituals" subtitleIcon="hands-pray" leading="hands-pray" right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {canAdd ? <HeaderIconButton icon="plus" label="Add seva" onPress={() => router.push('/add-seva')} /> : null}
            <HeaderBadge icon="hand-heart" value={list.length} />
          </View>
        }>
        <PillTabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'nitya', label: 'Nitya Seva', icon: 'calendar-refresh' },
            { key: 'arjita', label: 'Arjita Seva', icon: 'calendar-star' },
          ]}
        />
      </ScreenHeader>
      <FlatList
        data={list}
        key={tab}
        numColumns={2}
        keyExtractor={(s) => s.id}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        ListHeaderComponent={
          <Text style={styles.hint}>
            {tab === 'nitya' ? 'Daily rituals performed at the same time every day.' : 'Special sevas you can sponsor for a chosen date.'}
          </Text>
        }
        refreshControl={<RefreshControl refreshing={loading && sevas.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        ListEmptyComponent={
          <RemoteState
            loading={loading && sevas.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<SevaGridSkeleton cardWidth={cardW} />}
            empty={<EmptyState icon="hand-heart-outline" title="No sevas listed" message="Sevas added by the temple office will appear here." />}
          />
        }
        renderItem={({ item }) => (
          <SevaCard seva={item} width={cardW} onBook={() => setIntent({ kind: 'seva', title: item.name, purpose: item.code, seva: item })} />
        )}
      />
      <DonateSheet intent={intent} onClose={() => setIntent(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, color: colors.muted, marginBottom: 2, marginLeft: 2 },
});
