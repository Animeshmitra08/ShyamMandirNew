import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { img } from '../data/images';
import { colors, gradients, radius, shadow } from '../theme';
import type { Member } from '../types/Login';
import { initials } from '../utils/format';
import { Icon } from './Icon';
import { PressableScale } from './ui';

export function MemberCard({ m, width }: { m: Member; width: number }) {
  const year = new Date(m.joiningDate).getFullYear() || null;
  return (
    <PressableScale onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })} style={[styles.card, { width }]} scaleTo={0.97} accessibilityLabel={`${m.fullname}, ${m.roleName}`}>
      <View style={styles.media}>
        {m.images ? (
          <Image source={img(m.images)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.center]}>
            <Text style={styles.initials}>{initials(m.fullname)}</Text>
          </LinearGradient>
        )}
        {year ? (
          <View style={styles.year}>
            <Icon name="calendar-blank-outline" size={11} color={colors.white} />
            <Text style={styles.yearText}>{year}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 10 }}>
        <Text style={styles.role}>{m.roleName}</Text>
        <Text style={styles.name} numberOfLines={1}>{m.fullname}</Text>
        <View style={styles.info}>
          <View style={styles.infoRow}>
            <Icon name="calendar-check-outline" size={12} color={colors.brownInk} />
            <Text style={styles.infoText}>{year ? `Joined ${year}` : 'Member'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="phone-outline" size={12} color={colors.brownInk} />
            <Text style={styles.infoText}>{m.mobileNo || '—'}</Text>
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...shadow(1) },
  media: { height: 150, backgroundColor: colors.cream },
  center: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.white, fontSize: 34, fontWeight: '500', letterSpacing: 1 },
  year: { position: 'absolute', top: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(40,20,8,0.6)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  yearText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  role: { fontSize: 10, color: colors.brownInk, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: 2 },
  info: { backgroundColor: colors.cream, borderRadius: 10, padding: 8, marginTop: 8, gap: 4 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 11.5, color: colors.inkSoft },
});
