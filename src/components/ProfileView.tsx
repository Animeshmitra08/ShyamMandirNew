import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Animated, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients, shadow } from '../theme';
import { setScreenScrolled } from '../utils/scrolledScreens';
import { Icon, type IconName } from './Icon';
import { goBack } from './ScreenHeader';
import { Avatar, PressableScale, StatStrip } from './ui';

type Props = {
  title: string;
  subtitle: string;
  name: string;
  avatar?: string;
  roleLabel: string;
  roleIcon: IconName;
  stats: { value: string; label: string }[];
  showBack?: boolean;
  headerRight?: ReactNode;
  onAvatarPress?: () => void;
  footer?: ReactNode;
  bottomSpace?: number;
  /** Route name, so the root layout can switch to dark status bar icons over the white band. */
  scrollKey?: string;
  children: ReactNode;
};

/** Shared layout for My Profile and committee Member Profile. */
export function ProfileView({ title, subtitle, name, avatar, roleLabel, roleIcon, stats, showBack, headerRight, onAvatarPress, footer, bottomSpace = 40, scrollKey, children }: Props) {
  const insets = useSafeAreaInsets();

  // White band behind the status bar once the saffron header scrolls up under it.
  const [scrollY] = useState(() => new Animated.Value(0));
  const [headerH, setHeaderH] = useState(0);
  // Scroll distance at which the header's bottom (above its rounded corners) reaches the status bar.
  const gone = Math.max(headerH - insets.top - 24, 1);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => scrollKey && setScreenScrolled(scrollKey, e.nativeEvent.contentOffset.y > gone - 30),
      }),
    [scrollY, gone, scrollKey],
  );
  // A closed Member Profile mustn't leave the flag set for the next one, which opens at the top.
  useEffect(() => () => { if (scrollKey) setScreenScrolled(scrollKey, false); }, [scrollKey]);
  const bandFade = scrollY.interpolate({ inputRange: [gone - 60, gone - 10], outputRange: [0, 1], extrapolate: 'clamp' });
  // The header's contents ease out as they scroll away.
  const contentFade = scrollY.interpolate({ inputRange: [0, Math.max(gone - 40, 1)], outputRange: [1, 0.2], extrapolate: 'clamp' });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.ScrollView contentContainerStyle={{ paddingBottom: bottomSpace }} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}>
        <LinearGradient
          colors={gradients.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: insets.top + 8 }]}
          onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}
        >
          <Animated.View style={{ opacity: contentFade }}>
          <View style={styles.topRow}>
            {showBack ? (
              <PressableScale onPress={goBack} style={styles.round} accessibilityLabel="Go back" hitSlop={8}>
                <Icon name="arrow-left" size={22} color={colors.white} />
              </PressableScale>
            ) : <View style={{ width: 40 }} />}
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
            {headerRight ?? <View style={{ width: 40 }} />}
          </View>
          <View style={styles.center}>
            <Pressable onPress={onAvatarPress} disabled={!onAvatarPress} accessibilityLabel={onAvatarPress ? 'Change profile photo' : undefined}>
              <View style={styles.avatarRing}>
                <Avatar name={name} uri={avatar} size={96} />
              </View>
              {onAvatarPress ? (
                <View style={styles.editBadge}>
                  <Icon name="camera-outline" size={15} color={colors.white} />
                </View>
              ) : null}
            </Pressable>
            <Text style={styles.name}>{name}</Text>
            <View style={styles.role}>
              <Icon name={roleIcon} size={13} color={colors.brown} />
              <Text style={styles.roleText}>{roleLabel}</Text>
            </View>
            <View style={styles.activeRow}>
              <View style={styles.activeDot} />
              <Text style={styles.activeText}>Active Member</Text>
            </View>
          </View>
          </Animated.View>
        </LinearGradient>
        <View style={{ marginTop: -34, paddingHorizontal: 18 }}>
          <StatStrip items={stats} />
        </View>
        {children}
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[styles.statusBand, { height: insets.top, opacity: bandFade }]} />
      {footer}
    </View>
  );
}

export function HeaderRoundButton({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} style={styles.round} accessibilityLabel={label} hitSlop={8}>
      <Icon name={icon} size={19} color={colors.white} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1', ...shadow(1) },
  header: { paddingHorizontal: 16, paddingBottom: 54, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.white, fontSize: 18, fontWeight: '700' },
  subtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, marginTop: 1 },
  center: { alignItems: 'center', marginTop: 16 },
  avatarRing: { padding: 3, borderRadius: 54, backgroundColor: 'rgba(255,255,255,0.9)' },
  editBadge: { position: 'absolute', right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.ember, borderWidth: 2.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.white, fontSize: 22, fontWeight: '600', marginTop: 10 },
  role: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, marginTop: 8 },
  roleText: { color: colors.brown, fontWeight: '700', fontSize: 12 },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#69DB7C' },
  activeText: { color: 'rgba(255,255,255,0.92)', fontSize: 12 },
});
