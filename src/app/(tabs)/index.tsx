import { Image } from 'expo-image';
import { type Href, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnnouncementCard } from '../../components/AnnouncementCard';
import { DonateSheet, type DonateIntent } from '../../components/DonateSheet';
import { EventCard } from '../../components/EventCard';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { Icon, type IconName } from '../../components/Icon';
import { HighlightCard } from '../../components/PostCard';
import { ScheduleList } from '../../components/ScheduleList';
import { EventCardsSkeleton, ListRowsSkeleton, PostListSkeleton } from '../../components/Skeleton';
import { useAnnouncements } from '../../data/announcements';
import { useUnreadCount } from '../../data/notifications';
import { usePosts } from '../../data/posts';
import { Avatar, PressableScale, SectionTitle } from '../../components/ui';
import { LOCAL_IMAGES } from '../../data/images';
import { useProfile } from '../../context/AuthContext';
import { canManageContent, useEvents, useMemberRequests } from '../../data/remote';
import { QUOTES } from '../../data/seed';
import { useNow } from '../../hooks/useNow';
import { colors, gradients, radius, shadow, tints, type TintName } from '../../theme';
import { countdown, dayOfYear, fullDate, greeting, to12h } from '../../utils/format';
import { setScreenScrolled } from '../../utils/scrolledScreens';
import { nextAarti, scheduleWithStatus, seasonalCampaign, upcomingEvents } from '../../utils/temple';

const GRID_PAD = 12;
/** Hero photo height below the status bar. */
const HERO_H = 290;

type Tile = { key: string; title: string; sub: string; icon: IconName; tint: TintName; href: Href; badge?: number };

const PRIMARY: Tile[] = [
  { key: 'seva', title: 'Seva', sub: 'Offer service', icon: 'hand-heart', tint: 'rose', href: '/seva' },
  { key: 'events', title: 'Events', sub: 'What’s coming', icon: 'calendar-star', tint: 'violet', href: '/events' },
  { key: 'announcements', title: 'Announcements', sub: 'Temple news', icon: 'bullhorn', tint: 'orange', href: '/announcements' },
  { key: 'committee', title: 'Committee', sub: 'All members', icon: 'account-tie', tint: 'red', href: '/committee' },
  { key: 'community', title: 'Community', sub: 'Posts & moments', icon: 'message-text', tint: 'teal', href: '/community' },
  { key: 'gallery', title: 'Gallery', sub: 'Temple photos', icon: 'image-multiple', tint: 'purple', href: '/gallery' },
];
const MORE: Tile[] = [
  // Moved here from the main grid to make room for Announcements, keeping it at 6 tiles.
  { key: 'myposts', title: 'My Posts', sub: 'Your shared moments', icon: 'text-box-multiple-outline', tint: 'brown', href: '/my-posts' },
  { key: 'aarti', title: 'Aarti Timings', sub: 'Today’s schedule', icon: 'bell-ring', tint: 'orange', href: '/aarti' },
  { key: 'donate', title: 'Donate', sub: 'Support the temple', icon: 'gift', tint: 'green', href: '/donate' },
  { key: 'tx', title: 'Transactions', sub: 'Donation history', icon: 'receipt-text-outline', tint: 'blue', href: '/transactions' },
  { key: 'jap', title: 'Naam Jap', sub: 'Chant & count', icon: 'meditation', tint: 'gold', href: '/naam-jap' },
  { key: 'profile', title: 'My Profile', sub: 'Account & history', icon: 'account-circle', tint: 'orange', href: '/profile' },
];
/** Only shown to the Admin and President, who can add and edit roles. */
const ROLES_TILE: Tile = { key: 'roles', title: 'Roles', sub: 'Add & edit roles', icon: 'shield-account', tint: 'violet', href: '/roles' };

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // PressableScale styles its inner view, so a % width wouldn't resolve against the grid —
  // size tiles in pixels: three per row inside the grid's 12px side padding.
  const tileW = Math.floor((width - GRID_PAD * 2) / 3);
  const now = useNow(30_000);
  const profile = useProfile();
  const { data: allEvents, loading: eventsLoading } = useEvents();
  const name = profile?.name ?? 'Devotee';
  const { posts, loading: postsLoading } = usePosts(profile?.id);
  const unread = useUnreadCount();
  const { announcements, loading: annLoading } = useAnnouncements();
  const canManage = canManageContent(profile?.role);
  const pendingCount = useMemberRequests().data?.length ?? 0;
  const [expanded, setExpanded] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(() => dayOfYear(new Date()) % QUOTES.length);
  const [donate, setDonate] = useState<DonateIntent | null>(null);
  const quoteFade = useRef(new Animated.Value(1)).current;

  /* ---------- scroll animations (all on the native thread) ---------- */
  const [scrollY] = useState(() => new Animated.Value(0));
  // Scroll distance at which the hero's bottom edge reaches the status bar.
  const heroGone = HERO_H;
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        // Dark status bar icons once the white band is mostly in.
        listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => setScreenScrolled('index', e.nativeEvent.contentOffset.y > heroGone - 50),
      }),
    [scrollY, heroGone],
  );
  const bandFade = scrollY.interpolate({ inputRange: [heroGone - 90, heroGone - 30], outputRange: [0, 1], extrapolate: 'clamp' });
  const heroShift = scrollY.interpolate({ inputRange: [-150, 0, heroGone], outputRange: [-75, 0, heroGone * 0.5], extrapolateRight: 'clamp' });
  const heroScale = scrollY.interpolate({ inputRange: [-150, 0], outputRange: [1.35, 1], extrapolateRight: 'clamp' });
  const heroTextFade = scrollY.interpolate({ inputRange: [0, 170], outputRange: [1, 0], extrapolate: 'clamp' });
  const heroTextShift = scrollY.interpolate({ inputRange: [0, 170], outputRange: [0, 28], extrapolate: 'clamp' });
  const actionsFade = scrollY.interpolate({ inputRange: [0, heroGone - 120], outputRange: [1, 0], extrapolate: 'clamp' });

  const g = greeting(now.getHours());
  const schedule = useMemo(() => scheduleWithStatus(now), [now]);
  const next = useMemo(() => nextAarti(now), [now]);
  const events = useMemo(() => upcomingEvents(allEvents ?? [], now).slice(0, 5), [allEvents, now]);
  const campaign = seasonalCampaign(now);
  const quote = QUOTES[quoteIdx];

  const cycleQuote = () => {
    Animated.timing(quoteFade, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      setQuoteIdx((i) => (i + 1) % QUOTES.length);
      Animated.timing(quoteFade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
  };

  const toggleMore = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((e) => !e);
  };

  const requestsTile: Tile = {
    key: 'requests',
    title: 'Member Requests',
    sub: pendingCount ? `${pendingCount} waiting` : 'Approve sign-ups',
    icon: 'account-clock',
    tint: 'teal',
    href: '/member-requests',
    badge: pendingCount,
  };
  const more = canManage ? [...MORE, requestsTile, ROLES_TILE] : MORE;
  const tiles = expanded ? [...PRIMARY, ...more] : PRIMARY;

  return (
    <View style={{ flex: 1 }}>
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        {/* Hero */}
        <View style={{ height: HERO_H + insets.top, overflow: 'hidden' }}>
          {/* Parallax: the photo moves at half speed while scrolling, and stretches on an iOS pull-down. */}
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: heroShift }, { scale: heroScale }] }]}>
            <Image source={LOCAL_IMAGES.hero} style={StyleSheet.absoluteFill} contentFit="cover" />
          </Animated.View>
          <LinearGradient colors={gradients.heroFade} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: actionsFade }]} pointerEvents="box-none">
          <PressableScale
            onPress={() => router.push('/notifications')}
            style={[styles.heroBell, { top: insets.top + 10 }]}
            accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          >
            <Icon name="bell-outline" size={21} color={colors.white} />
            {unread ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
              </View>
            ) : null}
          </PressableScale>
          <PressableScale onPress={() => router.push('/profile')} style={[styles.heroAvatar, { top: insets.top + 10 }]} accessibilityLabel="My profile">
            <Avatar name={name} uri={profile?.avatar} size={38} ring />
          </PressableScale>
          </Animated.View>
          <Animated.View style={[styles.heroText, { opacity: heroTextFade, transform: [{ translateY: heroTextShift }] }]}>
            <View style={styles.row}>
              <Icon name="om" size={14} color={colors.gold} />
              <Text style={styles.eyebrow}>{g.hi}</Text>
            </View>
            <Text style={styles.hello} numberOfLines={2}>{g.en}, {name} 🌸</Text>
            <View style={[styles.row, { marginTop: 6 }]}>
              <Icon name="calendar-month-outline" size={13} color="rgba(255,255,255,0.8)" />
              <Text style={styles.date}>{fullDate(now)}</Text>
            </View>
          </Animated.View>
        </View>

        {/* Quote */}
        <Pressable onPress={cycleQuote} style={styles.quote} accessibilityHint="Shows another quote">
          <View style={styles.quoteIcon}>
            <Icon name="format-quote-open" size={20} color={colors.white} />
          </View>
          <Animated.View style={{ flex: 1, opacity: quoteFade }}>
            <Text style={styles.quoteText}>“{quote.text}”</Text>
            <Text style={styles.quoteBy}>— {quote.by}</Text>
          </Animated.View>
        </Pressable>

        {/* Next aarti */}
        <PressableScale onPress={() => router.push('/aarti')} style={styles.px} scaleTo={0.98} accessibilityLabel={`Next aarti ${next.item.name} at ${to12h(next.item.time)}`}>
          <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.aarti}>
            <View style={styles.aartiIcon}>
              <Icon name="candle" size={22} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.aartiLabel}>{next.tomorrow ? 'NEXT AARTI · TOMORROW' : 'NEXT AARTI'}</Text>
              <Text style={styles.aartiName} numberOfLines={1}>{next.item.name} · {to12h(next.item.time)}</Text>
            </View>
            <View style={styles.aartiPill}>
              <Icon name="timer-sand" size={13} color={colors.white} />
              <Text style={styles.aartiPillText}>{countdown(next.ms)}</Text>
            </View>
          </LinearGradient>
        </PressableScale>

        {/* Explore */}
        <SectionTitle icon="view-grid-outline" title="Explore Mandir" style={styles.section} />
        <View style={styles.grid}>
          {tiles.map((t) => (
            <PressableScale key={t.key} onPress={() => router.push(t.href)} style={[styles.tile, { width: tileW }]} accessibilityLabel={t.badge ? `${t.title}, ${t.badge} waiting` : t.title}>
              <View style={[styles.tileIcon, { backgroundColor: tints[t.tint].bg }]}>
                <Icon name={t.icon} size={22} color={tints[t.tint].fg} />
                {t.badge ? (
                  <View style={styles.tileBadge}>
                    <Text style={styles.badgeText}>{t.badge > 99 ? '99+' : t.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.tileTitle} numberOfLines={1}>{t.title}</Text>
              <Text style={styles.tileSub} numberOfLines={1}>{t.sub}</Text>
            </PressableScale>
          ))}
        </View>
        <Pressable onPress={toggleMore} style={styles.more} accessibilityRole="button">
          <Text style={styles.moreText}>{expanded ? 'See less' : `See more (${more.length})`}</Text>
          {/* Pending member requests live under See more — flag them so admins don't miss them. */}
          {!expanded && canManage && pendingCount ? (
            <View style={styles.moreBadge} accessibilityLabel={`${pendingCount} member requests waiting`}>
              <Text style={styles.badgeText}>{pendingCount > 99 ? '99+' : pendingCount}</Text>
            </View>
          ) : null}
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.brownInk} />
        </Pressable>

        {/* Announcements — hidden when there are none, except for the Admin / President, who can post one */}
        {announcements.length > 0 || annLoading || canManage ? (
          <>
            <SectionTitle
              icon="bullhorn-outline"
              title="Latest Announcements"
              action={announcements.length ? 'View all' : canManage ? 'Post' : undefined}
              onAction={() => router.push(announcements.length ? '/announcements' : '/announcement-form')}
              style={styles.section}
            />
            <View style={[styles.px, { gap: 10 }]}>
              {announcements.slice(0, 3).map((a) => (
                <AnnouncementCard key={a.id} a={a} compact onPress={() => router.push('/announcements')} actionHint="Open all announcements" />
              ))}
              {announcements.length === 0 ? (
                annLoading ? <ListRowsSkeleton count={1} /> : <Text style={styles.noEvents}>No announcements yet. Tap Post to share temple news.</Text>
              ) : null}
            </View>
          </>
        ) : null}

        {/* Schedule */}
        <SectionTitle icon="clock-outline" title="Today’s Schedule" action="Timings" onAction={() => router.push('/aarti')} style={styles.section} />
        <View style={styles.px}>
          <ScheduleList items={schedule} />
        </View>

        {/* Events */}
        <SectionTitle icon="calendar-month" title="Upcoming Events" action="View all" onAction={() => router.push('/events')} style={styles.section} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 6 }}>
          {events.map((e) => <EventCard key={e.id} e={e} />)}
          {events.length === 0 ? (
            eventsLoading && !allEvents ? <EventCardsSkeleton /> : <Text style={styles.noEvents}>No upcoming events right now.</Text>
          ) : null}
        </ScrollView>

        {/* Seasonal campaign */}
        <View style={[styles.px, { marginTop: 24 }]}>
          <LinearGradient colors={gradients.green} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.campaign}>
            <Icon name="hands-pray" size={64} color="rgba(255,255,255,0.18)" style={styles.campaignArt} />
            <Text style={styles.campaignTitle}>{campaign.title}</Text>
            <Text style={styles.campaignBody}>{campaign.body}</Text>
            <PressableScale
              onPress={() => setDonate({ kind: 'donation', title: campaign.purpose, purpose: campaign.purpose, suggested: 251 })}
              style={styles.campaignBtn}
              haptic
              accessibilityLabel="Offer seva"
            >
              <Icon name="hand-heart" size={15} color={colors.green} />
              <Text style={styles.campaignBtnText}>Offer Seva</Text>
            </PressableScale>
          </LinearGradient>
        </View>

        {/* Community */}
        <SectionTitle icon="newspaper-variant-outline" title="Community Highlights" action="Read more" onAction={() => router.push('/community')} style={styles.section} />
        <View style={[styles.px, { gap: 14 }]}>
          {posts.slice(0, 2).map((p) => <HighlightCard key={p.id} post={p} onPress={() => router.push('/community')} />)}
          {posts.length === 0 ? (
            postsLoading ? <PostListSkeleton count={1} /> : <Text style={styles.noEvents}>No community posts yet.</Text>
          ) : null}
        </View>
      </Animated.ScrollView>

      {/* White band behind the status bar, fading in as the hero photo scrolls under it. */}
      <Animated.View pointerEvents="none" style={[styles.statusBand, { height: insets.top, opacity: bandFade }]} />

      <DonateSheet intent={donate} onClose={() => setDonate(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  px: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { marginHorizontal: 16, marginTop: 28, marginBottom: 12 },
  heroAvatar: { position: 'absolute', right: 16 },
  statusBand: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1', ...shadow(1) },
  // Sits left of the 38px avatar (+2px ring each side) with a 10px gap.
  heroBell: { position: 'absolute', right: 16 + 42 + 10, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.28)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.red, borderWidth: 1.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  heroText: { position: 'absolute', left: 16, right: 16, bottom: 50 },
  eyebrow: { color: colors.gold, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  hello: { color: colors.white, fontSize: 24, fontWeight: '700', lineHeight: 30, marginTop: 6 },
  date: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5 },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: -30, marginBottom: 16, backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, ...shadow(2) },
  quoteIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.saffron, alignItems: 'center', justifyContent: 'center' },
  quoteText: { fontSize: 14.5, color: colors.ink, fontStyle: 'italic', lineHeight: 21 },
  quoteBy: { fontSize: 12, color: colors.brownInk, marginTop: 3 },
  aarti: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.lg, padding: 14, ...shadow(2, colors.ember) },
  aartiIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  aartiLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1 },
  aartiName: { color: colors.white, fontSize: 16, fontWeight: '700', marginTop: 3 },
  aartiPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(80,25,0,0.3)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  aartiPillText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: GRID_PAD },
  tile: { paddingHorizontal: 4, paddingVertical: 10, alignItems: 'center' },
  tileIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileBadge: { position: 'absolute', top: -5, right: -7, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.red, borderWidth: 1.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  moreBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 14, fontWeight: '600', color: colors.ink, textAlign: 'center', marginTop: 8, lineHeight: 18 },
  tileSub: { fontSize: 11.5, color: colors.muted, textAlign: 'center', marginTop: 2, lineHeight: 15 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center', borderWidth: 1, borderColor: '#EBD8C4', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8, marginTop: 8 },
  moreText: { fontSize: 13, color: colors.brownInk, fontWeight: '600' },
  noEvents: { fontSize: 13, color: colors.muted, paddingVertical: 8 },
  campaign: { borderRadius: radius.lg, padding: 16, overflow: 'hidden' },
  campaignArt: { position: 'absolute', right: 14, top: 22 },
  campaignTitle: { color: colors.white, fontSize: 17, fontWeight: '700', marginRight: 60 },
  campaignBody: { color: 'rgba(255,255,255,0.92)', fontSize: 13, marginTop: 4, marginRight: 60, lineHeight: 18 },
  campaignBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, marginTop: 12 },
  campaignBtnText: { color: colors.green, fontWeight: '700', fontSize: 13 },
});
