import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow } from '../theme';

/* ---------- Shared pulse ----------
 * Every placeholder bone reads one Animated.Value, so all of them fade in step and
 * only one native animation runs no matter how many bones are on screen. It starts
 * with the first mounted bone and stops when the last one unmounts. */
const LOW = 0.55;
const pulse = new Animated.Value(LOW);
let loop: Animated.CompositeAnimation | null = null;
let users = 0;

// A stopped Animated.loop can't be restarted reliably, so each start builds a fresh one.
function start() {
  if (loop || reduceMotion) return;
  loop = Animated.loop(
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: LOW, duration: 750, useNativeDriver: true }),
    ]),
  );
  loop.start();
}
function stop() {
  loop?.stop();
  loop = null;
  pulse.setValue(LOW);
}

// Respect the system "Reduce motion" setting: hold a steady tone instead of pulsing.
let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduceMotion = v; if (v) stop(); }).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
  reduceMotion = v;
  if (v) stop();
  else if (users > 0) start();
});

function usePulse() {
  useEffect(() => {
    if (users++ === 0) start();
    return () => {
      if (--users === 0) stop();
    };
  }, []);
  return pulse;
}

const BONE = '#F0E3D5';

/** A single grey-cream block standing in for text, an image or an icon while content loads. */
export function Skeleton({ width = '100%', height = 12, r = 6, style }: { width?: DimensionValue; height?: DimensionValue; r?: number; style?: StyleProp<ViewStyle> }) {
  const opacity = usePulse();
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: BONE, opacity }, style]} />;
}

/** Wraps a placeholder so screen readers announce one "Loading" instead of many empty boxes. */
function Loading({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      {children}
    </View>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ---------- Events ---------- */

/** Matches EventRow: date block, category, title, two meta lines, chevron. */
export function EventRowSkeleton() {
  return (
    <View style={s.eventRow}>
      <Skeleton width={62} height={72} r={16} />
      <View style={{ flex: 1, gap: 7 }}>
        <Skeleton width={70} height={10} />
        <Skeleton width="80%" height={15} />
        <Skeleton width="50%" height={11} />
        <Skeleton width="65%" height={11} />
      </View>
    </View>
  );
}

export function EventListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <Loading style={{ gap: 12 }}>
      {range(count).map((i) => <EventRowSkeleton key={i} />)}
    </Loading>
  );
}

/** Matches the home carousel EventCard (236 × 140). */
export function EventCardsSkeleton({ count = 2, width = 236 }: { count?: number; width?: number }) {
  return (
    <Loading style={{ flexDirection: 'row', gap: 12 }}>
      {range(count).map((i) => (
        <View key={i} style={[s.eventCard, { width }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Skeleton width={58} height={20} r={10} />
            <Skeleton width={22} height={22} r={11} />
          </View>
          <View style={{ gap: 8 }}>
            <Skeleton width="75%" height={16} />
            <Skeleton width="55%" height={11} />
          </View>
        </View>
      ))}
    </Loading>
  );
}

/** Event details: date / time / venue rows and the About text. Sits under the screen header. */
export function EventDetailSkeleton() {
  return (
    <Loading>
      <View style={[s.card, { marginHorizontal: 16, marginTop: 16, paddingVertical: 4 }]}>
        {range(3).map((i) => <InfoRowSkeleton key={i} last={i === 2} />)}
      </View>
      <View style={{ paddingHorizontal: 20, marginTop: 22, gap: 9 }}>
        <Skeleton width={70} height={15} />
        <Skeleton height={12} />
        <Skeleton height={12} />
        <Skeleton width="70%" height={12} />
      </View>
    </Loading>
  );
}

/* ---------- Seva ---------- */

/** Matches SevaCard: image with price tag, code, name, description, info box, button. */
function SevaCardSkeleton({ width }: { width: number }) {
  return (
    <View style={[s.gridCard, { width }]}>
      <Skeleton height={108} r={0} />
      <View style={{ padding: 10, gap: 6 }}>
        <Skeleton width={46} height={9} />
        <Skeleton width="85%" height={14} />
        <Skeleton width="65%" height={11} />
        <Skeleton height={48} r={10} style={{ marginTop: 4 }} />
        <Skeleton height={38} r={10} style={{ marginTop: 4 }} />
      </View>
    </View>
  );
}

export function SevaGridSkeleton({ cardWidth, count = 4 }: { cardWidth: number; count?: number }) {
  return (
    <Loading style={s.grid}>
      {range(count).map((i) => <SevaCardSkeleton key={i} width={cardWidth} />)}
    </Loading>
  );
}

/* ---------- Members ---------- */

/** Matches MemberCard: photo, role, name, joined / phone box. */
function MemberCardSkeleton({ width }: { width: number }) {
  return (
    <View style={[s.gridCard, { width }]}>
      <Skeleton height={150} r={0} />
      <View style={{ padding: 10, gap: 6 }}>
        <Skeleton width={54} height={9} />
        <Skeleton width="80%" height={14} />
        <Skeleton height={44} r={10} style={{ marginTop: 2 }} />
      </View>
    </View>
  );
}

/** Committee list: role headings, each with a row of member cards, as the real list is grouped. */
export function MemberGridSkeleton({ cardWidth, groups = [2, 4] }: { cardWidth: number; groups?: number[] }) {
  return (
    <Loading>
      {groups.map((n, g) => (
        <View key={g} style={{ paddingHorizontal: 16, marginTop: 22 }}>
          <View style={s.termRow}>
            <Skeleton width={16} height={16} r={8} />
            <Skeleton width={90} height={13} />
            <View style={s.line} />
            <Skeleton width={24} height={24} r={12} />
          </View>
          <View style={s.grid}>
            {range(n).map((i) => <MemberCardSkeleton key={i} width={cardWidth} />)}
          </View>
        </View>
      ))}
    </Loading>
  );
}

/** Member profile: avatar, name, role pill, stat strip and two detail sections. Sits under the screen header. */
export function MemberProfileSkeleton() {
  return (
    <Loading>
      <View style={{ alignItems: 'center', marginTop: 24, gap: 10 }}>
        <Skeleton width={102} height={102} r={51} />
        <Skeleton width={160} height={20} />
        <Skeleton width={96} height={22} r={11} />
      </View>
      <View style={[s.card, s.stats]}>
        {range(3).map((i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <Skeleton width="60%" height={15} />
            <Skeleton width="75%" height={10} />
          </View>
        ))}
      </View>
      {[3, 4].map((rows, sec) => (
        <View key={sec} style={{ marginHorizontal: 16, marginTop: 22 }}>
          <Skeleton width={120} height={15} style={{ marginBottom: 12, marginLeft: 2 }} />
          <View style={[s.card, { paddingVertical: 4 }]}>
            {range(rows).map((i) => <InfoRowSkeleton key={i} last={i === rows - 1} />)}
          </View>
        </View>
      ))}
    </Loading>
  );
}

/** Matches InfoRow: tinted icon square, small label, value. */
function InfoRowSkeleton({ last }: { last?: boolean }) {
  return (
    <View style={[s.infoRow, !last && s.infoDivider]}>
      <Skeleton width={40} height={40} r={12} />
      <View style={{ flex: 1, gap: 7 }}>
        <Skeleton width={64} height={10} />
        <Skeleton width="70%" height={13} />
      </View>
    </View>
  );
}

/* ---------- Simple rows (transactions, roles) ---------- */

/** Icon square, two text lines and a short value on the right — a receipt or role row. */
export function ListRowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Loading style={{ gap: 10 }}>
      {range(count).map((i) => (
        <View key={i} style={[s.card, s.txRow]}>
          <Skeleton width={44} height={44} r={12} />
          <View style={{ flex: 1, gap: 7 }}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="80%" height={11} />
          </View>
          <Skeleton width={56} height={15} />
        </View>
      ))}
    </Loading>
  );
}

/* ---------- Community posts ---------- */

/** Matches PostCard: author row, caption lines, photo, action bar. */
export function PostListSkeleton({ count = 2 }: { count?: number }) {
  return (
    <Loading style={{ gap: 16 }}>
      {range(count).map((i) => (
        <View key={i} style={[s.card, { overflow: 'hidden' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
            <Skeleton width={40} height={40} r={20} />
            <View style={{ flex: 1, gap: 7 }}>
              <Skeleton width="45%" height={13} />
              <Skeleton width="25%" height={10} />
            </View>
          </View>
          <View style={{ paddingHorizontal: 14, gap: 7, marginBottom: 12 }}>
            <Skeleton height={12} />
            <Skeleton width="60%" height={12} />
          </View>
          <Skeleton height={240} r={0} />
          <View style={{ flexDirection: 'row', gap: 18, padding: 14 }}>
            <Skeleton width={54} height={18} r={9} />
            <Skeleton width={54} height={18} r={9} />
            <Skeleton width={54} height={18} r={9} />
          </View>
        </View>
      ))}
    </Loading>
  );
}

/** Square photo tiles in a wrapping grid. */
export function PhotoGridSkeleton({ size, count = 9, gap = 8 }: { size: number; count?: number; gap?: number }) {
  return (
    <Loading style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {range(count).map((i) => <Skeleton key={i} width={size} height={size} r={12} />)}
    </Loading>
  );
}

/* ---------- Forms ---------- */

/** Stand-in for a row of selectable chips (e.g. the role picker). */
export function ChipsSkeleton({ widths = [78, 96, 70, 110] }: { widths?: number[] }) {
  return (
    <Loading style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {widths.map((w, i) => <Skeleton key={i} width={w} height={36} r={radius.pill} />)}
    </Loading>
  );
}

/** Labelled input fields, grouped like the member form. */
export function FormSkeleton({ groups = [3, 3] }: { groups?: number[] }) {
  return (
    <Loading style={{ padding: 16 }}>
      {groups.map((n, g) => (
        <View key={g}>
          <Skeleton width={80} height={10} style={{ marginTop: 6, marginBottom: 14 }} />
          {range(n).map((i) => (
            <View key={i} style={{ marginBottom: 16, gap: 8 }}>
              <Skeleton width={90 + ((i * 37) % 50)} height={12} />
              <Skeleton height={50} r={14} />
            </View>
          ))}
        </View>
      ))}
    </Loading>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, ...shadow(1) },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: radius.lg, padding: 12, ...shadow(1) },
  eventCard: { height: 140, borderRadius: radius.lg, padding: 14, justifyContent: 'space-between', backgroundColor: colors.white, ...shadow(1) },
  gridCard: { backgroundColor: colors.white, borderRadius: radius.md, overflow: 'hidden', ...shadow(1) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  termRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  line: { flex: 1, height: 1, backgroundColor: '#EADBCB' },
  stats: { flexDirection: 'row', marginHorizontal: 18, marginTop: 20, paddingVertical: 14 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  infoDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1' },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
});
