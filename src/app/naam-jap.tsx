import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef } from 'react';
import { Alert, Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { toast } from '../components/Toast';
import { Card } from '../components/ui';
import { japResetMala, japTap, MALA, useStore } from '../store';
import { colors, gradients, shadow } from '../theme';
import { dayKey } from '../utils/format';

/** A 108-bead mala counter: tap the centre to chant, beads fill as you go. */
export default function NaamJap() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const jap = useStore((s) => s.jap);
  const pulse = useRef(new Animated.Value(1)).current;
  const size = Math.min(width - 48, 330);
  const r = size / 2 - 8;
  const today = jap.day === dayKey() ? jap.today : 0;

  const tap = () => {
    const completed = japTap();
    pulse.setValue(0.93);
    Animated.spring(pulse, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 10 }).start();
    if (completed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast('Mala complete — जय श्री श्याम 🙏', 'star-four-points');
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const reset = () =>
    Alert.alert('Restart this mala?', 'Your lifetime and today’s counts are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restart', onPress: japResetMala },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Naam Jap" subtitle="Tap the centre with each chant" leading="back" />
      <View style={[styles.body, { paddingBottom: insets.bottom + 20 }]}>
        <Text style={styles.mantra}>जय श्री श्याम</Text>
        <View style={{ width: size, height: size, marginTop: 18 }}>
          {Array.from({ length: MALA }, (_, i) => {
            const a = (i / MALA) * Math.PI * 2 - Math.PI / 2;
            const filled = i < jap.current;
            const big = i === 0;
            const d = big ? 12 : 7;
            return (
              <View
                key={i}
                style={{
                  position: 'absolute', width: d, height: d, borderRadius: d / 2,
                  left: size / 2 + r * Math.cos(a) - d / 2, top: size / 2 + r * Math.sin(a) - d / 2,
                  backgroundColor: big ? colors.ember : filled ? colors.saffron : '#EADCCD',
                }}
              />
            );
          })}
          <Pressable onPress={tap} style={[styles.centerWrap, { margin: size * 0.14 }]} accessibilityRole="button" accessibilityLabel={`Chant. ${jap.current} of ${MALA}`}>
            <Animated.View style={{ flex: 1, transform: [{ scale: pulse }] }}>
              <LinearGradient colors={gradients.splash} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.center}>
                <Icon name="om" size={26} color="rgba(255,255,255,0.75)" />
                <Text style={styles.count}>{jap.current}</Text>
                <Text style={styles.of}>of {MALA}</Text>
              </LinearGradient>
            </Animated.View>
          </Pressable>
        </View>

        <View style={styles.stats}>
          {[
            { v: today, l: 'Today' },
            { v: Math.floor(jap.total / MALA), l: 'Malas' },
            { v: jap.total, l: 'Lifetime' },
          ].map((s) => (
            <Card key={s.l} style={styles.stat}>
              <Text style={styles.statV}>{s.v.toLocaleString('en-IN')}</Text>
              <Text style={styles.statL}>{s.l}</Text>
            </Card>
          ))}
        </View>
        <Pressable onPress={reset} style={styles.reset} hitSlop={8}>
          <Icon name="restart" size={16} color={colors.brownInk} />
          <Text style={styles.resetText}>Restart mala</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  mantra: { fontSize: 22, fontWeight: '700', color: colors.brown },
  centerWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 999 },
  center: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', ...shadow(3, colors.ember) },
  count: { color: colors.white, fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  of: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 28, alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  statV: { fontSize: 20, fontWeight: '800', color: colors.ink },
  statL: { fontSize: 12, color: colors.muted, marginTop: 2 },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18 },
  resetText: { color: colors.brownInk, fontWeight: '600', fontSize: 14 },
});
