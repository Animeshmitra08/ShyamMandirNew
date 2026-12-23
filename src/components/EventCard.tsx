import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow } from '../theme';
import { dayName, monthShort, to12h } from '../utils/format';
import { isToday, type EventInstance } from '../utils/temple';
import { Icon } from './Icon';
import { PressableScale } from './ui';

/** Compact gradient card used in the home carousel. */
export function EventCard({ e, width = 236 }: { e: EventInstance; width?: number }) {
  return (
    <PressableScale onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={[{ width }, shadow(2, e.colors[1])]} accessibilityLabel={e.title}>
      <LinearGradient colors={e.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.compact}>
        <View style={styles.topRow}>
          <View style={styles.dateChip}>
            <Text style={styles.dateText}>{isToday(e, new Date()) ? 'TODAY' : `${e.date.getDate()} ${monthShort(e.date).toUpperCase()}`}</Text>
          </View>
          <Icon name={e.icon} size={22} color="rgba(255,255,255,0.95)" />
        </View>
        <Text style={styles.title} numberOfLines={1}>{e.title}</Text>
        <View style={styles.metaRow}>
          <Icon name="map-marker" size={12} color="rgba(255,255,255,0.85)" />
          <Text style={styles.meta} numberOfLines={1}>{dayName(e.date)} · {e.location}</Text>
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

/** Full-width card used on the Events tab. */
export function EventRow({ e, attending }: { e: EventInstance; attending: boolean }) {
  return (
    <PressableScale onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={styles.row} scaleTo={0.98} accessibilityLabel={e.title}>
      <LinearGradient colors={e.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dateBlock}>
        <Text style={styles.blockDay}>{e.date.getDate()}</Text>
        <Text style={styles.blockMonth}>{monthShort(e.date).toUpperCase()}</Text>
      </LinearGradient>
      <View style={{ flex: 1, paddingVertical: 2 }}>
        <Text style={styles.rowCat}>{e.category}</Text>
        <Text style={styles.rowTitle} numberOfLines={1}>{e.title}</Text>
        <View style={[styles.metaRow, { marginTop: 6 }]}>
          <Icon name="clock-outline" size={13} color={colors.muted} />
          <Text style={styles.rowMeta}>{dayName(e.date)}{e.time ? `, ${to12h(e.time)}` : ''}</Text>
        </View>
        <View style={[styles.metaRow, { marginTop: 3 }]}>
          <Icon name="map-marker-outline" size={13} color={colors.muted} />
          <Text style={styles.rowMeta} numberOfLines={1}>{e.location}</Text>
        </View>
      </View>
      {attending ? (
        <View style={styles.going}>
          <Icon name="check" size={12} color={colors.green} />
          <Text style={styles.goingText}>Going</Text>
        </View>
      ) : (
        <Icon name="chevron-right" size={22} color={colors.faint} />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  compact: { height: 140, borderRadius: radius.lg, padding: 14, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dateChip: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  dateText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  title: { color: colors.white, fontSize: 17, fontWeight: '700', marginTop: 'auto' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  meta: { color: 'rgba(255,255,255,0.88)', fontSize: 12, flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: radius.lg, padding: 12, ...shadow(1) },
  dateBlock: { width: 62, height: 72, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  blockDay: { color: colors.white, fontSize: 24, fontWeight: '800' },
  blockMonth: { color: 'rgba(255,255,255,0.9)', fontSize: 11, fontWeight: '700' },
  rowCat: { fontSize: 11, color: colors.brownInk, fontWeight: '700' },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 1 },
  rowMeta: { fontSize: 12, color: colors.muted, flex: 1 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#E6F6E8', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  goingText: { color: colors.green, fontSize: 11, fontWeight: '700' },
});
