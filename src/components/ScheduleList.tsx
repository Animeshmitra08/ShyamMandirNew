import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import type { ScheduleStatus } from '../utils/temple';
import { to12h } from '../utils/format';
import type { ScheduleItem } from '../types';
import { Icon } from './Icon';
import { Card } from './ui';

export function ScheduleList({ items, detailed }: { items: (ScheduleItem & { status: ScheduleStatus })[]; detailed?: boolean }) {
  return (
    <Card style={{ overflow: 'hidden' }}>
      {items.map((it, i) => {
        const done = it.status === 'done';
        const now = it.status === 'now';
        const next = it.status === 'next';
        return (
          <View key={it.id} style={[styles.row, i < items.length - 1 && styles.divider, now && { backgroundColor: colors.cream }]}>
            <View style={[styles.icon, now && { backgroundColor: colors.saffron }, next && { backgroundColor: colors.gold }]}>
              <Icon name={it.icon} size={20} color={now || next ? colors.white : done ? colors.faint : colors.inkSoft} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, done && styles.doneText]}>{it.name}</Text>
              <Text style={styles.time}>{detailed ? `${to12h(it.time)}  ·  ${it.note}` : it.time}</Text>
            </View>
            {done ? <Icon name="check-circle" size={18} color={colors.faint} /> : null}
            {now ? (
              <View style={styles.nowBadge}>
                <View style={styles.dot} />
                <Text style={styles.nowText}>NOW</Text>
              </View>
            ) : null}
            {next ? (
              <View style={styles.nextBadge}>
                <Text style={styles.nextText}>UP NEXT</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EADFD3' },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F4EEE8', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  doneText: { textDecorationLine: 'line-through', color: colors.muted, fontWeight: '500' },
  time: { fontSize: 12, color: colors.muted, marginTop: 2 },
  nowBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.brown, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  nowText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  nextBadge: { backgroundColor: '#FFE066', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  nextText: { color: '#7A5600', fontSize: 10.5, fontWeight: '800' },
});
