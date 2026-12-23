import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { ScheduleList } from '../components/ScheduleList';
import { ScreenHeader } from '../components/ScreenHeader';
import { Card, SectionTitle } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { colors, gradients, radius, shadow } from '../theme';
import { to12h } from '../utils/format';
import { nextAarti, scheduleWithStatus } from '../utils/temple';

const pad = (n: number) => String(n).padStart(2, '0');

export default function Aarti() {
  const insets = useSafeAreaInsets();
  const now = useNow(1000);
  const next = useMemo(() => nextAarti(now), [now]);
  const items = useMemo(() => scheduleWithStatus(now), [now]);
  const secs = Math.max(0, Math.floor(next.ms / 1000));
  const parts = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60];

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Aarti Timings" subtitle="Daily darshan schedule" leading="back" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }}>
        <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Text style={styles.heroLabel}>{next.tomorrow ? 'Next aarti, tomorrow' : 'Next aarti'}</Text>
          <Text style={styles.heroName}>{next.item.name}</Text>
          <Text style={styles.heroTime}>{to12h(next.item.time)}</Text>
          <View style={styles.clock}>
            {parts.map((p, i) => (
              <View key={i} style={styles.clockCell}>
                <Text style={styles.clockNum}>{pad(p)}</Text>
                <Text style={styles.clockUnit}>{['hours', 'min', 'sec'][i]}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        <SectionTitle icon="clock-outline" title="Today" style={{ marginTop: 24, marginBottom: 12, marginHorizontal: 2 }} />
        <ScheduleList items={items} detailed />

        <Card style={styles.note}>
          <Icon name="information-outline" size={20} color={colors.brownInk} />
          <Text style={styles.noteText}>Timings may change on Ekadashi, festivals and during the Phalgun mela. Updates are posted in the Community feed.</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 22, alignItems: 'center', ...shadow(3, colors.ember) },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  heroName: { color: colors.white, fontSize: 26, fontWeight: '800', marginTop: 4 },
  heroTime: { color: 'rgba(255,255,255,0.9)', fontSize: 15, marginTop: 2 },
  clock: { flexDirection: 'row', gap: 10, marginTop: 18 },
  clockCell: { width: 76, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(80,25,0,0.25)', alignItems: 'center' },
  clockNum: { color: colors.white, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  clockUnit: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  note: { flexDirection: 'row', gap: 10, padding: 14, marginTop: 16, backgroundColor: colors.cream },
  noteText: { flex: 1, fontSize: 13, color: colors.inkSoft, lineHeight: 19 },
});
