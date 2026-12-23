import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { img } from '../data/images';
import { colors, gradients, radius, shadow } from '../theme';
import type { Seva } from '../types';
import { Icon } from './Icon';
import { PressableScale } from './ui';

export function SevaCard({ seva, width, onBook }: { seva: Seva; width: number; onBook: () => void }) {
  return (
    <View style={[styles.card, { width }]}>
      <View style={styles.media}>
        {seva.image ? (
          <Image source={img(seva.image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <LinearGradient colors={gradients.placeholder} style={[StyleSheet.absoluteFill, styles.center]}>
            <Icon name={seva.icon} size={44} color={colors.brown} />
          </LinearGradient>
        )}
        <View style={styles.price}>
          <Text style={styles.priceText}>₹ {seva.price}</Text>
        </View>
      </View>
      <View style={{ padding: 10 }}>
        <Text style={styles.code}>{seva.code}</Text>
        <Text style={styles.name} numberOfLines={1}>{seva.name}</Text>
        <Text style={styles.desc} numberOfLines={1}>{seva.description}</Text>
        <View style={styles.info}>
          <View style={styles.infoRow}>
            <Icon name="clock-outline" size={13} color={colors.brownInk} />
            <Text style={styles.infoText} numberOfLines={1}>{seva.timeLabel || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="account-outline" size={13} color={colors.brownInk} />
            <Text style={styles.infoText} numberOfLines={1}>{seva.pandit}</Text>
          </View>
        </View>
        <PressableScale onPress={onBook} style={styles.btn} haptic accessibilityLabel={`Book ${seva.name}`}>
          <Icon name="hand-heart" size={15} color={colors.white} />
          <Text style={styles.btnText}>Book seva</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...shadow(1) },
  media: { height: 108, backgroundColor: colors.creamDeep },
  center: { alignItems: 'center', justifyContent: 'center' },
  price: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(40,20,8,0.65)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  priceText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  code: { fontSize: 10, color: colors.brownInk, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  name: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 2 },
  desc: { fontSize: 12, color: colors.muted, marginTop: 2 },
  info: { backgroundColor: colors.cream, borderRadius: 10, padding: 8, marginTop: 10, gap: 5 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 11.5, color: colors.inkSoft, flex: 1 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.brown, borderRadius: 10, height: 38, marginTop: 10 },
  btnText: { color: colors.white, fontWeight: '700', fontSize: 13.5 },
});
