import { StyleSheet, Text, View } from 'react-native';
import type { Announcement } from '../data/announcements';
import { colors, radius, shadow, tints } from '../theme';
import { timeAgo } from '../utils/format';
import { Icon } from './Icon';
import { PressableScale } from './ui';

/**
 * One announcement. `compact` (Home) clamps the message to two lines; the full list shows all of it.
 * `onPress` is optional — on the list it opens the edit form for the Admin / President.
 */
export function AnnouncementCard({ a, compact, onPress, actionHint }: { a: Announcement; compact?: boolean; onPress?: () => void; actionHint?: string }) {
  const tint = a.important ? tints.red : tints.orange;
  const label = `${a.important ? 'Important announcement' : 'Announcement'}: ${a.title}. ${a.message}`;
  return (
    <PressableScale onPress={onPress} disabled={!onPress} scaleTo={0.98} style={[styles.card, a.important && styles.important]} accessibilityLabel={actionHint ? `${label}. ${actionHint}` : label}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: tint.bg }]}>
          <Icon name={a.important ? 'bullhorn' : 'bullhorn-outline'} size={18} color={tint.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={compact ? 1 : 3}>{a.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>{a.authorName} · {timeAgo(a.createdAt)}</Text>
        </View>
        {a.important ? (
          <View style={styles.badge}>
            <Icon name="pin" size={11} color={colors.white} />
            <Text style={styles.badgeText}>Important</Text>
          </View>
        ) : null}
      </View>
      {a.message ? <Text style={styles.message} numberOfLines={compact ? 2 : undefined}>{a.message}</Text> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, borderLeftWidth: 4, borderLeftColor: colors.saffron, ...shadow(1) },
  important: { borderLeftColor: colors.red, backgroundColor: '#FFF8F6' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 11.5, color: colors.muted, marginTop: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.red, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: colors.white, fontSize: 10.5, fontWeight: '700' },
  message: { fontSize: 13.5, color: colors.inkSoft, lineHeight: 20, marginTop: 10 },
});
