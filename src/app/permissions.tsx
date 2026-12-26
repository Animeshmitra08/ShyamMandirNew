import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { Skeleton } from '../components/Skeleton';
import { Button } from '../components/ui';
import { type PermissionKey, STATUS_LOOK, usePermissions } from '../hooks/usePermissions';
import { colors, radius, shadow, tints, type TintName } from '../theme';

/** Every phone permission the app uses, so a member doesn't have to guess what each is for. */
const ITEMS: { key: PermissionKey; title: string; why: string; icon: IconName; tint: TintName }[] = [
  { key: 'notifications', title: 'Notifications', why: 'Event reminders, announcements, and replies to your posts.', icon: 'bell-ring', tint: 'orange' },
  { key: 'photos', title: 'Photos', why: 'Choose pictures for posts and your profile photo. Only the photos you pick are shared.', icon: 'image-multiple', tint: 'purple' },
  { key: 'camera', title: 'Camera', why: 'Take a darshan photo straight from the Create Post screen.', icon: 'camera', tint: 'blue' },
];

export default function PermissionsScreen() {
  const insets = useSafeAreaInsets();
  const { statuses, request } = usePermissions();

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="App Permissions" subtitle="What the app can use on this phone" leading="back" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 + insets.bottom }}>
        <Text style={styles.intro}>The app only asks when a feature needs it. Turning a permission off just stops that feature; everything else keeps working.</Text>

        {ITEMS.map((it) => {
          const s = statuses?.[it.key];
          const look = s ? STATUS_LOOK[s.status] : null;
          const t = tints[it.tint];
          // Granted needs nothing; "unknown" means the module isn't in this build, so there's nothing to open.
          const action = !s || s.status === 'granted' || s.status === 'unknown'
            ? null
            : s.status === 'undetermined' || (s.status === 'denied' && s.canAskAgain)
              ? 'Allow'
              : s.status === 'limited'
                ? 'Change'
                : 'Open settings';
          return (
            <View key={it.key} style={styles.card}>
              <View style={styles.head}>
                <View style={[styles.icon, { backgroundColor: t.bg }]}>
                  <Icon name={it.icon} size={20} color={t.fg} />
                </View>
                <Text style={styles.title}>{it.title}</Text>
                {look ? (
                  <View style={[styles.pill, { backgroundColor: look.bg }]}>
                    <Text style={[styles.pillText, { color: look.color }]}>{look.label}</Text>
                  </View>
                ) : (
                  <Skeleton width={70} height={22} r={11} />
                )}
              </View>
              <Text style={styles.why}>{it.why}</Text>
              {s?.status === 'denied' && !s.canAskAgain ? (
                <Text style={styles.hint}>Blocked in phone settings — tap Open settings, then allow {it.title.toLowerCase()}.</Text>
              ) : null}
              {action ? <Button label={action} small variant={action === 'Allow' ? 'primary' : 'outline'} onPress={() => request(it.key)} style={{ alignSelf: 'flex-start', marginTop: 12 }} /> : null}
            </View>
          );
        })}

        <Pressable onPress={() => Linking.openSettings().catch(() => {})} style={styles.settings} accessibilityRole="button">
          <Icon name="cog-outline" size={18} color={colors.brown} />
          <Text style={styles.settingsText}>Open phone settings for this app</Text>
          <Icon name="open-in-new" size={16} color={colors.brown} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginHorizontal: 2 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, ...shadow(1) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 15.5, fontWeight: '700', color: colors.ink },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '700' },
  why: { fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginTop: 10 },
  hint: { fontSize: 12, color: colors.red, marginTop: 6 },
  settings: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8, paddingVertical: 13, borderRadius: radius.lg, borderWidth: 1, borderColor: '#E8D9CA', backgroundColor: colors.white },
  settingsText: { color: colors.brown, fontWeight: '700', fontSize: 14 },
});
