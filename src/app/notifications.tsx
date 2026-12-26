import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import notifee, { AuthorizationStatus } from 'react-native-notify-kit';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { HeaderIconButton, ScreenHeader } from '../components/ScreenHeader';
import { Button, EmptyState } from '../components/ui';
import {
  clearNotifications,
  markAllRead,
  markRead,
  NOTIFICATION_LOOK,
  notificationRoute,
  reloadNotificationsFromDisk,
  removeNotification,
  useNotifications,
  type InboxItem,
} from '../data/notifications';
import { colors, radius, shadow, tints } from '../theme';
import { timeAgo } from '../utils/format';

const DAY = 24 * 60 * 60 * 1000;

/** "Today", "Yesterday", then "Earlier" — newest first within each. */
function groupByDay(items: InboxItem[]) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = start.getTime();
  const groups: { title: string; data: InboxItem[] }[] = [
    { title: 'Today', data: [] },
    { title: 'Yesterday', data: [] },
    { title: 'Earlier', data: [] },
  ];
  for (const n of items) groups[n.receivedAt >= today ? 0 : n.receivedAt >= today - DAY ? 1 : 2].data.push(n);
  return groups.filter((g) => g.data.length);
}

/** Notifications this phone has received, newest first. Tap one to open what it's about. */
export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const items = useNotifications();
  const unread = items.filter((n) => !n.read).length;
  const sections = useMemo(() => groupByDay(items), [items]);
  const [blocked, setBlocked] = useState(false);

  // Each visit: pick up pushes saved while the app was closed, and check push is allowed.
  useFocusEffect(
    useCallback(() => {
      reloadNotificationsFromDisk();
      notifee
        .getNotificationSettings()
        .then((s) => setBlocked(s.authorizationStatus === AuthorizationStatus.DENIED))
        .catch(() => setBlocked(false));
    }, []),
  );

  const open = (n: InboxItem) => {
    markRead(n.id);
    const href = notificationRoute(n.data);
    if (href) router.push(href);
  };

  const confirmRemove = (n: InboxItem) =>
    Alert.alert('Remove notification?', n.title || n.body, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeNotification(n.id) },
    ]);

  const confirmClear = () =>
    Alert.alert('Clear all notifications?', 'This only clears the list on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: clearNotifications },
    ]);

  const openSettings = () => {
    (Platform.OS === 'android' ? notifee.openNotificationSettings() : Linking.openSettings()).catch(() => Linking.openSettings());
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'You’re all caught up'}
        leading="back"
        right={unread ? <HeaderIconButton icon="check-all" label="Mark all as read" onPress={markAllRead} /> : undefined}
      />
      <SectionList
        sections={sections}
        keyExtractor={(n) => n.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }}
        ListHeaderComponent={
          blocked ? (
            <View style={styles.banner}>
              <Icon name="bell-off-outline" size={22} color={colors.brown} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>Notifications are turned off</Text>
                <Text style={styles.bannerBody}>Turn them on to hear about new events, posts and replies.</Text>
              </View>
              <Button label="Turn on" small variant="brown" onPress={openSettings} />
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => <Text style={styles.section}>{section.title}</Text>}
        renderItem={({ item, index, section }) => {
          const look = NOTIFICATION_LOOK[item.type];
          const t = tints[look.tint];
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <Pressable
              onPress={() => open(item)}
              onLongPress={() => confirmRemove(item)}
              android_ripple={{ color: colors.line }}
              style={[styles.row, first && styles.rowFirst, last && styles.rowLast, !last && styles.divider, !item.read && styles.rowUnread]}
              accessibilityRole="button"
              accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.body}. ${timeAgo(item.receivedAt)}`}
              accessibilityHint="Opens it. Long press to remove."
            >
              <View style={[styles.icon, { backgroundColor: t.bg }]}>
                <Icon name={look.icon} size={20} color={t.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, !item.read && styles.titleUnread]} numberOfLines={1}>{item.title || look.label}</Text>
                {item.body ? <Text style={styles.body} numberOfLines={2}>{item.body}</Text> : null}
                <Text style={styles.meta}>{look.label} · {timeAgo(item.receivedAt)}</Text>
              </View>
              {!item.read ? <View style={styles.dot} /> : null}
            </Pressable>
          );
        }}
        SectionSeparatorComponent={() => <View style={{ height: 4 }} />}
        ListEmptyComponent={
          <EmptyState
            icon="bell-outline"
            title="No notifications yet"
            message="New events, community posts, likes and replies will show up here."
            style={{ marginTop: 40 }}
          />
        }
        ListFooterComponent={
          items.length ? (
            <View style={styles.footer}>
              <Text style={styles.hint}>Long press a notification to remove it.</Text>
              <Pressable onPress={confirmClear} hitSlop={10} accessibilityRole="button">
                <Text style={styles.clear}>Clear all</Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.creamDeep, borderRadius: radius.lg, padding: 14, marginBottom: 8 },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  bannerBody: { fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  section: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 14, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, backgroundColor: colors.white, ...shadow(1) },
  rowFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  rowUnread: { backgroundColor: '#FFF9F2' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9DDD1' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14.5, fontWeight: '500', color: colors.ink },
  titleUnread: { fontWeight: '700' },
  body: { fontSize: 13, color: colors.inkSoft, marginTop: 2, lineHeight: 18 },
  meta: { fontSize: 11.5, color: colors.muted, marginTop: 5 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.saffron, marginTop: 6 },
  footer: { alignItems: 'center', gap: 10, marginTop: 22 },
  hint: { fontSize: 12, color: colors.muted },
  clear: { fontSize: 14, fontWeight: '700', color: colors.red },
});
