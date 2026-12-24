import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Linking, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DonateSheet, type DonateIntent } from '../../components/DonateSheet';
import { Icon } from '../../components/Icon';
import { RemoteState } from '../../components/RemoteState';
import { goBack, ScreenHeader } from '../../components/ScreenHeader';
import { EventDetailSkeleton } from '../../components/Skeleton';
import { toast } from '../../components/Toast';
import { Button, Card, EmptyState, InfoRow, PressableScale } from '../../components/ui';
import { useEvents } from '../../data/remote';
import { useNow } from '../../hooks/useNow';
import { toggleRsvp, useStore } from '../../store';
import { colors } from '../../theme';
import { fullDate, timeRange, to12h } from '../../utils/format';
import { findEvent, isToday } from '../../utils/temple';

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const rsvps = useStore((s) => s.rsvps);
  const [intent, setIntent] = useState<DonateIntent | null>(null);
  const { data: events = [], loading, error, reload } = useEvents();
  const e = findEvent(events, id);

  if (!e) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title="Event" leading="back" />
        <RemoteState loading={loading && events.length === 0} error={error} onRetry={reload} skeleton={<EventDetailSkeleton />} empty={<EmptyState icon="calendar-remove-outline" title="Event not found" message="It may have been rescheduled. Check the Events tab for the latest list." />} />
      </View>
    );
  }

  const going = rsvps.includes(e.id);
  const rsvp = () => {
    toggleRsvp(e.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(going ? 'You’re no longer marked as attending' : `See you at ${e.title} 🙏`, going ? 'calendar-remove' : 'calendar-check');
  };
  const share = () =>
    Share.share({ message: `${e.title}\n${fullDate(e.date)}${e.time ? `, ${to12h(e.time)}` : ''}\n${e.location}\n\n${e.description}\n\nJai Shri Shyam 🙏` }).catch(() => {});

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <LinearGradient colors={e.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <View style={styles.topRow}>
            <PressableScale onPress={goBack} style={styles.round} accessibilityLabel="Go back" hitSlop={8}>
              <Icon name="arrow-left" size={22} color={colors.white} />
            </PressableScale>
            <PressableScale onPress={share} style={styles.round} accessibilityLabel="Share event" hitSlop={8}>
              <Icon name="share-variant" size={19} color={colors.white} />
            </PressableScale>
          </View>
          <Icon name={e.icon} size={120} color="rgba(255,255,255,0.14)" style={styles.art} />
          <View style={styles.cat}>
            <Text style={styles.catText}>{isToday(e, now) ? 'Today' : e.category}</Text>
          </View>
          <Text style={styles.title}>{e.title}</Text>
          <View style={styles.people}>
            <Icon name="account-group" size={16} color="rgba(255,255,255,0.9)" />
            <Text style={styles.peopleText}>{going ? 'You’re attending' : e.organizer ? `Organised by ${e.organizer}` : 'All devotees welcome'}</Text>
          </View>
        </LinearGradient>

        <Card style={{ marginHorizontal: 16, marginTop: -26, paddingVertical: 4 }}>
          <InfoRow icon="calendar-month" tint="orange" label="Date" value={fullDate(e.date)} />
          <InfoRow icon="clock-outline" tint="violet" label="Time" value={timeRange(e.time, e.endTime)} />
          <InfoRow icon="map-marker-outline" tint="green" label="Venue" value={e.location} last={!e.contactNumber} />
          {e.contactNumber ? (
            <InfoRow icon="phone" tint="blue" label="Contact" value={e.contactNumber} onPress={() => Linking.openURL(`tel:${e.contactNumber}`).catch(() => {})} last />
          ) : null}
        </Card>

        <View style={{ paddingHorizontal: 20, marginTop: 22 }}>
          <Text style={styles.h}>About</Text>
          <Text style={styles.p}>{e.description}</Text>
          <Card style={styles.offer}>
            <Icon name="hand-heart" size={22} color={colors.brownInk} />
            <View style={{ flex: 1 }}>
              <Text style={styles.offerTitle}>Sponsor this event</Text>
              <Text style={styles.offerBody}>Your offering goes toward bhog, decoration and prasad.</Text>
            </View>
            <Button label="Offer" small variant="brown" onPress={() => setIntent({ kind: 'donation', title: `${e.title} Seva`, purpose: e.title, suggested: 251 })} />
          </Card>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button label={going ? 'You’re attending' : 'I’ll attend'} icon={going ? 'check-circle' : 'calendar-plus'} variant={going ? 'outline' : 'primary'} onPress={rsvp} style={{ flex: 1 }} />
      </View>
      <DonateSheet intent={intent} onClose={() => setIntent(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 18, paddingBottom: 48, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  art: { position: 'absolute', right: -10, bottom: 10 },
  cat: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.24)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginTop: 26 },
  catText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  title: { color: colors.white, fontSize: 28, fontWeight: '800', marginTop: 10 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  peopleText: { color: 'rgba(255,255,255,0.92)', fontSize: 13 },
  h: { fontSize: 16, fontWeight: '700', color: colors.ink },
  p: { fontSize: 14.5, color: colors.inkSoft, lineHeight: 22, marginTop: 6 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 20, backgroundColor: colors.cream },
  offerTitle: { fontSize: 14.5, fontWeight: '700', color: colors.ink },
  offerBody: { fontSize: 12, color: colors.muted, marginTop: 2 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(250,246,241,0.97)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
