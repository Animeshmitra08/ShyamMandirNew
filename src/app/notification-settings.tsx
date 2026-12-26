import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { toast } from '../components/Toast';
import { Button, LinkRow, Section, SwitchRow } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { PREF_ROWS, setNotificationPref, useNotificationPrefs } from '../data/notificationPrefs';
import { clearNotifications, useNotifications } from '../data/notifications';
import { canManageContent } from '../data/remote';
import { usePermissions } from '../hooks/usePermissions';
import { countEventDayReminders, openSystemNotificationSettings, sendTestNotification } from '../Services/NotificationServices';
import { colors, radius, shadow } from '../theme';

/** Which notifications this member gets, the phone permission, a test alert and the inbox. */
export default function NotificationSettingsScreen() {
  const insets = useSafeAreaInsets();
  const prefs = useNotificationPrefs();
  const canManage = canManageContent(useProfile()?.role);
  const inbox = useNotifications();
  const unread = inbox.filter((n) => !n.read).length;
  const { statuses, request } = usePermissions();
  const [reminders, setReminders] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      countEventDayReminders().then(setReminders);
    }, []),
  );

  const perm = statuses?.notifications.status;
  const allowed = perm === 'granted' || perm === 'limited';
  const rows = PREF_ROWS.filter((r) => !r.adminOnly || canManage);
  const mutedCount = rows.filter((r) => !prefs[r.key]).length;

  const banner = !statuses
    ? null
    : allowed
      ? { icon: 'bell-check' as const, tone: styles.on, title: 'Notifications are on', body: mutedCount ? `${mutedCount} ${mutedCount === 1 ? 'type is' : 'types are'} muted below.` : 'You’ll get every type of alert below.', action: null }
      : perm === 'undetermined'
        ? { icon: 'bell-outline' as const, tone: styles.off, title: 'Notifications aren’t set up', body: 'Allow notifications to hear about events, announcements and replies.', action: 'Allow' }
        : perm === 'unknown'
          ? { icon: 'bell-cancel' as const, tone: styles.off, title: 'Notifications unavailable', body: 'This version of the app can’t show notifications. Install the full app build.', action: null }
          : { icon: 'bell-off-outline' as const, tone: styles.off, title: 'Notifications are blocked', body: 'They’re turned off in your phone’s settings, so nothing below will reach you.', action: 'Turn on' };

  const toggle = (key: (typeof rows)[number]['key'], value: boolean) => {
    setNotificationPref(key, value);
    // Reminders are scheduled from the root layout; give it a moment, then refresh the count.
    if (key === 'eventReminders') setTimeout(() => countEventDayReminders().then(setReminders), 800);
  };

  const test = async () => {
    if (!allowed) {
      Alert.alert('Notifications are off', 'Allow notifications first, then try the test again.', [
        { text: 'Cancel', style: 'cancel' },
        { text: perm === 'undetermined' ? 'Allow' : 'Open settings', onPress: () => request('notifications') },
      ]);
      return;
    }
    try {
      await sendTestNotification();
      toast('Test notification sent — check the top of your screen', 'bell-ring');
    } catch {
      toast('Couldn’t show a notification on this phone', 'alert-circle-outline');
    }
  };

  const confirmClear = () =>
    Alert.alert('Clear the inbox?', 'This only clears the list on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => { clearNotifications(); toast('Inbox cleared', 'check'); } },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Notifications" subtitle="Choose what reaches you" leading="back" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
        {banner ? (
          <View style={[styles.banner, banner.tone]}>
            <View style={[styles.bannerIcon, { backgroundColor: allowed ? '#CDEBD6' : '#F6DCCB' }]}>
              <Icon name={banner.icon} size={22} color={allowed ? colors.green : colors.brown} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>{banner.title}</Text>
              <Text style={styles.bannerBody}>{banner.body}</Text>
            </View>
            {banner.action ? <Button label={banner.action} small variant="brown" onPress={() => request('notifications')} /> : null}
          </View>
        ) : null}

        <Section icon="tune-variant" title="Notify me about">
          {rows.map((r, i) => (
            <SwitchRow
              key={r.key}
              icon={r.icon}
              tint={r.tint}
              label={r.title}
              detail={r.key === 'eventReminders' && prefs.eventReminders && reminders ? `${r.sub} · ${reminders} scheduled` : r.sub}
              value={prefs[r.key]}
              onChange={(v) => toggle(r.key, v)}
              last={i === rows.length - 1}
            />
          ))}
        </Section>
        <Text style={styles.note}>
          Muted types won’t pop up while the app is open and won’t be added to your inbox. When the app is closed your phone may still show them; to silence
          everything, turn notifications off in your phone’s settings.
        </Text>

        <Section icon="bell-cog-outline" title="Alerts">
          <LinkRow
            icon="volume-high"
            tint="orange"
            label="Sound & vibration"
            detail={Platform.OS === 'android' ? 'Change the alert sound, vibration and pop-up style' : 'Change sounds, banners and badges in iPhone settings'}
            onPress={() => openSystemNotificationSettings(true)}
          />
          <LinkRow icon="bell-check-outline" tint="green" label="Send a test notification" detail="Check that alerts appear on this phone" onPress={test} last />
        </Section>

        <Section icon="inbox-outline" title="Inbox">
          <LinkRow
            icon="bell-outline"
            tint="violet"
            label="Open notification inbox"
            detail={inbox.length ? `${inbox.length} saved on this phone` : 'Nothing received yet'}
            trailing={unread ? <View style={styles.badge}><Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text></View> : undefined}
            onPress={() => router.push('/notifications')}
          />
          <LinkRow icon="delete-sweep-outline" tint="red" label="Clear inbox" detail="Remove every saved notification" onPress={confirmClear} last />
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: radius.lg, borderWidth: 1, ...shadow(1) },
  on: { backgroundColor: '#F1FAF3', borderColor: '#CDEBD6' },
  off: { backgroundColor: '#FFF6EE', borderColor: '#F6DCCB' },
  bannerIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  bannerBody: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
  note: { fontSize: 12, color: colors.muted, marginHorizontal: 20, marginTop: 8, lineHeight: 17 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
});
