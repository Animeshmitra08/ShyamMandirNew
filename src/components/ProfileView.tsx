import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients } from '../theme';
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
  children: ReactNode;
};

/** Shared layout for My Profile and committee Member Profile. */
export function ProfileView({ title, subtitle, name, avatar, roleLabel, roleIcon, stats, showBack, headerRight, onAvatarPress, footer, bottomSpace = 40, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={gradients.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 8 }]}>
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
        </LinearGradient>
        <View style={{ marginTop: -34, paddingHorizontal: 18 }}>
          <StatStrip items={stats} />
        </View>
        {children}
      </ScrollView>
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
