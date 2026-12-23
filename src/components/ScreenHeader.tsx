import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients } from '../theme';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './ui';

type Props = {
  title: string;
  subtitle?: string;
  subtitleIcon?: IconName;
  /** 'back' shows a back button; an icon name shows a decorative emblem. */
  leading?: 'back' | IconName;
  right?: ReactNode;
  children?: ReactNode;
};

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

export function ScreenHeader({ title, subtitle, subtitleIcon, leading, right, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={gradients.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.wrap, { paddingTop: insets.top + 10 }]}>
      <View style={styles.row}>
        {leading === 'back' ? (
          <PressableScale onPress={goBack} style={styles.lead} accessibilityLabel="Go back" hitSlop={8}>
            <Icon name="arrow-left" size={22} color={colors.white} />
          </PressableScale>
        ) : leading ? (
          <View style={styles.lead}>
            <Icon name={leading} size={22} color={colors.white} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? (
            <View style={styles.subRow}>
              {subtitleIcon ? <Icon name={subtitleIcon} size={12} color="rgba(255,255,255,0.85)" /> : null}
              <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>
            </View>
          ) : null}
        </View>
        {right}
      </View>
      {children ? <View style={{ marginTop: 16 }}>{children}</View> : null}
    </LinearGradient>
  );
}

export function HeaderIconButton({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} style={styles.lead} accessibilityLabel={label} hitSlop={8}>
      <Icon name={icon} size={20} color={colors.white} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lead: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.white, fontSize: 21, fontWeight: '700' },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
});
