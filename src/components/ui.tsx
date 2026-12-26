import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef } from 'react';
import {
  ActivityIndicator, Animated, Pressable, ScrollView, type StyleProp, StyleSheet, Switch, Text, View, type ViewStyle,
} from 'react-native';
import { img } from '../data/images';
import { colors, gradients, radius, shadow, tints, type TintName } from '../theme';
import { colorFor, initials } from '../utils/format';
import { Icon, type IconName } from './Icon';

/* ---------- PressableScale: gentle press feedback used across the app ---------- */
type PressableScaleProps = {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disabled?: boolean;
  haptic?: boolean;
  accessibilityLabel?: string;
  hitSlop?: number;
};
export function PressableScale({ children, onPress, onLongPress, style, scaleTo = 0.96, disabled, haptic, accessibilityLabel, hitSlop }: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // Flex sizing must sit on the outer Pressable — it's the element inside the parent row/column.
  // On the inner view it did nothing, so e.g. two `flex: 1` buttons shrank to their label widths.
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, ...inner } = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable
      style={{ flex, flexGrow, flexShrink, flexBasis, alignSelf }}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onLongPress={onLongPress}
      onPress={() => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
    >
      <Animated.View style={[inner, { transform: [{ scale }] }, disabled && { opacity: 0.5 }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------- Card ---------- */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/* ---------- SectionTitle ---------- */
export function SectionTitle({ icon, title, action, onAction, style }: { icon: IconName; title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionRow, style]}>
      <Icon name={icon} size={18} color={colors.brownInk} />
      <Text style={styles.sectionTitle} numberOfLines={1}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} style={styles.sectionAction} accessibilityRole="button">
          <Text style={styles.sectionActionText}>{action}</Text>
          <Icon name="chevron-right" size={16} color={colors.brownInk} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------- Section: titled card block ---------- */
export function Section({ icon, title, children, style }: { icon: IconName; title: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginHorizontal: 16, marginTop: 22 }, style]}>
      <View style={[styles.sectionRow, { marginBottom: 10, marginHorizontal: 2 }]}>
        <Icon name={icon} size={18} color={colors.brownInk} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <Card style={{ paddingVertical: 4 }}>{children}</Card>
    </View>
  );
}

/* ---------- Chip ---------- */
export function Chip({ label, icon, selected, onPress }: { label: string; icon?: IconName; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected }}>
      {icon && selected ? <Icon name={icon} size={14} color={colors.white} /> : null}
      <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {children}
    </ScrollView>
  );
}

/* ---------- PillTabs: segmented control on gradient headers ---------- */
export function PillTabs<T extends string>({ options, value, onChange }: { options: { key: T; label: string; icon: IconName }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => {
              if (!on) Haptics.selectionAsync().catch(() => {});
              onChange(o.key);
            }}
            style={[styles.pill, on && styles.pillOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Icon name={o.icon} size={15} color={on ? colors.brown : colors.white} />
            <Text style={[styles.pillText, on && { color: colors.brown }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- HeaderBadge ---------- */
export function HeaderBadge({ icon, value }: { icon: IconName; value: number | string }) {
  return (
    <View style={styles.badge}>
      <Icon name={icon} size={13} color={colors.white} />
      <Text style={styles.badgeText}>{value}</Text>
    </View>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon, title, message, actionLabel, onAction, style }: { icon: IconName; title: string; message: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.empty, style]}>
      <Icon name={icon} size={46} color={colors.faint} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMsg}>{message}</Text>
      {actionLabel ? <Button label={actionLabel} onPress={onAction} style={{ marginTop: 18, alignSelf: 'center' }} small /> : null}
    </View>
  );
}

/* ---------- Avatar ---------- */
export function Avatar({ name, uri, size = 40, ring }: { name: string; uri?: string; size?: number; ring?: boolean }) {
  const ringStyle = ring ? { borderWidth: Math.max(2, size / 28), borderColor: colors.white } : null;
  if (uri) {
    return <Image source={img(uri)} style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.creamDeep }, ringStyle]} contentFit="cover" />;
  }
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(name), alignItems: 'center', justifyContent: 'center' }, ringStyle]}>
      <Text style={{ color: colors.white, fontWeight: '700', fontSize: size * 0.38 }}>{initials(name)}</Text>
    </View>
  );
}

/* ---------- InfoRow ---------- */
export function InfoRow({ icon, tint, label, value, onPress, last }: { icon: IconName; tint: TintName; label: string; value: string; onPress?: () => void; last?: boolean }) {
  const t = tints[tint];
  const content = (
    <View style={[styles.infoRow, !last && styles.infoDivider]}>
      <View style={[styles.infoIcon, { backgroundColor: t.bg }]}>
        <Icon name={icon} size={19} color={t.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || '—'}</Text>
      </View>
      {onPress ? <Icon name="chevron-right" size={20} color={colors.faint} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} android_ripple={{ color: colors.line }} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      {content}
    </Pressable>
  ) : content;
}

/* ---------- LinkRow: tappable navigation row ---------- */
export function LinkRow({ icon, tint, label, detail, trailing, onPress, last }: {
  icon: IconName; tint: TintName; label: string;
  /** Small grey line under the label (e.g. current status). */
  detail?: string;
  /** Shown before the chevron (e.g. a badge). */
  trailing?: ReactNode;
  onPress: () => void; last?: boolean;
}) {
  const t = tints[tint];
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      style={[styles.infoRow, !last && styles.infoDivider]}
    >
      <View style={[styles.infoIcon, { backgroundColor: t.bg, width: 36, height: 36 }]}>
        <Icon name={icon} size={18} color={t.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: colors.ink, fontWeight: '500' }}>{label}</Text>
        {detail ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }} numberOfLines={2}>{detail}</Text> : null}
      </View>
      {trailing}
      <Icon name="chevron-right" size={20} color={colors.faint} />
    </Pressable>
  );
}

/* ---------- SwitchRow: on/off setting ---------- */
export function SwitchRow({ icon, tint, label, detail, value, onChange, disabled, last }: {
  icon: IconName; tint: TintName; label: string; detail?: string;
  value: boolean; onChange: (v: boolean) => void; disabled?: boolean; last?: boolean;
}) {
  const t = tints[tint];
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      android_ripple={disabled ? undefined : { color: colors.line }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      style={[styles.infoRow, !last && styles.infoDivider, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.infoIcon, { backgroundColor: t.bg, width: 36, height: 36 }]}>
        <Icon name={icon} size={18} color={t.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: colors.ink, fontWeight: '500' }}>{label}</Text>
        {detail ? <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>{detail}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.saffron, false: '#D9CBBE' }}
        thumbColor={colors.white}
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

/* ---------- StatStrip ---------- */
export function StatStrip({ items }: { items: { value: string; label: string }[] }) {
  return (
    <View style={styles.stats}>
      {items.map((it, i) => (
        <View key={it.label} style={[styles.statCell, i > 0 && styles.statDivider]}>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{it.value}</Text>
          <Text style={styles.statLabel}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/* ---------- Button ---------- */
export function Button({ label, icon, onPress, variant = 'primary', style, small, loading, disabled }: {
  label: string; icon?: IconName; onPress?: () => void; variant?: 'primary' | 'brown' | 'outline' | 'ghost'; style?: StyleProp<ViewStyle>; small?: boolean; loading?: boolean; disabled?: boolean;
}) {
  const fg = variant === 'outline' || variant === 'ghost' ? colors.brown : colors.white;
  const inner = (
    <>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg }, small && { fontSize: 14 }]}>{label}</Text>
    </>
  );
  const pad = small ? styles.btnSmall : styles.btn;
  return (
    <PressableScale onPress={onPress} disabled={disabled || loading} style={style} haptic accessibilityLabel={label}>
      {variant === 'primary' ? (
        <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={pad}>{inner}</LinearGradient>
      ) : (
        <View style={[pad, variant === 'brown' && { backgroundColor: colors.brown }, variant === 'outline' && styles.btnOutline]}>{inner}</View>
      )}
    </PressableScale>
  );
}

export const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, ...shadow(1) },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: 0.2, flex: 1 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 8 },
  sectionActionText: { fontSize: 13, color: colors.brownInk, fontWeight: '600' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8D9CA', backgroundColor: colors.white },
  chipOn: { backgroundColor: colors.brown, borderColor: colors.brown },
  chipText: { fontSize: 13, color: colors.inkSoft, fontWeight: '500' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.2)' },
  pillOn: { backgroundColor: colors.white },
  pillText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(70,25,0,0.28)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  badgeText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  empty: { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 14 },
  emptyMsg: { fontSize: 13, color: colors.muted, marginTop: 6, textAlign: 'center', lineHeight: 19 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  infoDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1' },
  infoIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 10.5, letterSpacing: 0.6, color: colors.muted, fontWeight: '600', textTransform: 'uppercase' },
  infoValue: { fontSize: 15, color: colors.ink, marginTop: 2 },
  stats: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.md, paddingVertical: 14, ...shadow(2) },
  statCell: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: colors.line },
  statValue: { fontSize: 16, fontWeight: '700', color: colors.brown },
  statLabel: { fontSize: 11, color: colors.muted, marginTop: 3 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 16, paddingHorizontal: 20 },
  btnSmall: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 12, paddingHorizontal: 16 },
  btnOutline: { borderWidth: 1.5, borderColor: '#E3CDB6', backgroundColor: colors.white },
  btnText: { fontSize: 16, fontWeight: '700' },
});
