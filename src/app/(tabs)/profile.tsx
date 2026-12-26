import * as ImagePicker from 'expo-image-picker';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '../../components/FloatingTabBar';
import { Icon, type IconName } from '../../components/Icon';
import { HeaderRoundButton, ProfileView } from '../../components/ProfileView';
import { toast } from '../../components/Toast';
import { Card, InfoRow, LinkRow, Section } from '../../components/ui';
import { useAuth, useProfile } from '../../context/AuthContext';
import { usePosts } from '../../data/posts';
import { PREF_ROWS, useNotificationPrefs } from '../../data/notificationPrefs';
import { useUnreadCount } from '../../data/notifications';
import { annualTotal, canManageContent, useMemberRequests, useMyTransactions } from '../../data/remote';
import { usePermissions } from '../../hooks/usePermissions';
import { fileUploadApi } from '../../Services/Api';
import { useStore } from '../../store';
import { colors, tints, type TintName } from '../../theme';
import { inr, mediumDate, tenure } from '../../utils/format';

const LINKS: { icon: IconName; tint: TintName; label: string; href: Href }[] = [
  { icon: 'receipt-text-outline', tint: 'blue', label: 'Transactions & receipts', href: '/transactions' },
  { icon: 'text-box-multiple-outline', tint: 'brown', label: 'My posts', href: '/my-posts' },
  { icon: 'meditation', tint: 'gold', label: 'Naam Jap counter', href: '/naam-jap' },
  { icon: 'bell-ring', tint: 'orange', label: 'Aarti timings', href: '/aarti' },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, updateUser } = useAuth();
  const profile = useProfile();
  const { data: transactions } = useMyTransactions(user);
  const { posts } = usePosts(profile?.id);
  const jap = useStore((s) => s.jap);
  const since = profile?.memberSince ? new Date(profile.memberSince) : null;
  const myPosts = posts.filter((p) => p.authorId === profile?.id).length;
  const offered = transactions.reduce((n, t) => n + t.transAmount, 0);

  const [uploading, setUploading] = useState(false);
  const unread = useUnreadCount();
  const prefs = useNotificationPrefs();
  const isManager = canManageContent(profile?.role);
  const muted = PREF_ROWS.filter((r) => (!r.adminOnly || isManager) && !prefs[r.key]).length;
  const pendingCount = useMemberRequests().data?.length ?? 0;
  const notif = usePermissions().statuses?.notifications.status;

  // The root layout redirects to /login once the session is gone.
  if (!profile) return null;

  const pickAvatar = async () => {
    if (uploading) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    try {
      const uploaded = await fileUploadApi.post(res.assets[0].uri);
      await updateUser({ images: uploaded.fileName });
      toast('Profile photo updated', 'camera');
    } catch {
      toast('Couldn’t update your photo. Try again.', 'alert-circle-outline');
    } finally {
      setUploading(false);
    }
  };

  const confirmLogout = () =>
    Alert.alert('Log out?', 'You’ll need your username and password to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => { logout(); } },
    ]);

  return (
    <ProfileView
      title="My Profile"
      subtitle="Account & devotion details"
      name={profile.name}
      avatar={profile.avatar}
      roleLabel={profile.role}
      roleIcon="account-circle-outline"
      onAvatarPress={pickAvatar}
      headerRight={<HeaderRoundButton icon="pencil" label="Edit profile" onPress={() => router.push('/edit-profile')} />}
      bottomSpace={TAB_BAR_SPACE + insets.bottom}
      scrollKey="profile"
      stats={[
        { value: since ? tenure(profile.memberSince) : '—', label: 'Tenure' },
        { value: since ? mediumDate(since) : '—', label: 'Member Since' },
        { value: inr(annualTotal(transactions), true), label: 'Annual Seva' },
      ]}
    >
      <Section icon="account-circle-outline" title="Account">
        <InfoRow icon="at" tint="orange" label="Username" value={profile.username} />
        <InfoRow icon="phone" tint="blue" label="Mobile" value={profile.mobile} />
        <InfoRow icon="email-outline" tint="rose" label="Email" value={profile.email} />
        <InfoRow icon="map-marker-outline" tint="green" label="Address" value={profile.address} last />
      </Section>

      <Section icon="card-account-details-outline" title="Personal Details">
        <InfoRow icon="account-supervisor-outline" tint="violet" label="Father’s name" value={profile.fatherName} />
        <InfoRow icon="gender-male-female" tint="teal" label="Gender" value={profile.gender} />
        <InfoRow icon="ring" tint="rose" label="Marital status" value={profile.maritalStatus} />
        <InfoRow icon="card-account-details-outline" tint="brown" label="Member ID" value={profile.memberId} last />
      </Section>

      <View style={{ marginHorizontal: 16, marginTop: 22 }}>
        <View style={styles.titleRow}>
          <Icon name="hands-pray" size={18} color={colors.brownInk} />
          <Text style={styles.title}>Your devotion</Text>
        </View>
        <View style={styles.devGrid}>
          {[
            { v: inr(offered), l: 'Total offered', i: 'gift' as const, t: 'green' as const },
            { v: String(transactions.length), l: 'Receipts', i: 'receipt-text-outline' as const, t: 'rose' as const },
            { v: String(myPosts), l: 'Posts shared', i: 'image-multiple' as const, t: 'purple' as const },
            { v: jap.total.toLocaleString('en-IN'), l: 'Naam jap', i: 'meditation' as const, t: 'gold' as const },
          ].map((d) => (
            <Card key={d.l} style={styles.devCard}>
              <View style={[styles.devIcon, { backgroundColor: tints[d.t].bg }]}>
                <Icon name={d.i} size={18} color={tints[d.t].fg} />
              </View>
              <Text style={styles.devValue}>{d.v}</Text>
              <Text style={styles.devLabel}>{d.l}</Text>
            </Card>
          ))}
        </View>
      </View>

      <Section icon="link-variant" title="Shortcuts">
        {LINKS.map((l, i) => (
          <LinkRow key={l.label} icon={l.icon} tint={l.tint} label={l.label} onPress={() => router.push(l.href)} last={i === LINKS.length - 1} />
        ))}
      </Section>

      {isManager ? (
        <Section icon="shield-crown-outline" title="Committee tools">
          <LinkRow
            icon="account-clock"
            tint="teal"
            label="Member requests"
            detail={pendingCount ? `${pendingCount} waiting for approval` : 'No pending requests'}
            trailing={pendingCount ? <View style={styles.badge}><Text style={styles.badgeText}>{pendingCount > 99 ? '99+' : pendingCount}</Text></View> : undefined}
            onPress={() => router.push('/member-requests')}
          />
          <LinkRow icon="shield-account" tint="violet" label="Roles" detail="Add and edit member roles" onPress={() => router.push('/roles')} last />
        </Section>
      ) : null}

      <Section icon="cog-outline" title="Settings">
        <LinkRow
          icon="bell-cog-outline"
          tint="orange"
          label="Notifications"
          detail={
            notif === 'denied' ? 'Blocked on this phone' : notif === 'undetermined' ? 'Not set up yet' : muted ? `${muted} ${muted === 1 ? 'type' : 'types'} muted` : 'All alerts on'
          }
          onPress={() => router.push('/notification-settings')}
        />
        <LinkRow
          icon="bell-outline"
          tint="violet"
          label="Notification inbox"
          detail={unread ? `${unread} unread` : 'You’re all caught up'}
          onPress={() => router.push('/notifications')}
        />
        <LinkRow icon="shield-lock-outline" tint="teal" label="App permissions" detail="Notifications, photos and camera" onPress={() => router.push('/permissions')} last />
      </Section>

      <Pressable onPress={confirmLogout} style={styles.reset} accessibilityRole="button">
        <Icon name="logout" size={18} color={colors.red} />
        <Text style={styles.resetText}>Log out</Text>
      </Pressable>
      <Text style={styles.version}>Shyam Mandir · v1.0.0 · जय श्री श्याम</Text>
    </ProfileView>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, marginHorizontal: 2 },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  devGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  devCard: { width: '48.4%', padding: 14 },
  devIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  devValue: { fontSize: 19, fontWeight: '700', color: colors.ink, marginTop: 10 },
  devLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  reset: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, marginHorizontal: 16, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: '#F5C9CB', backgroundColor: '#FFF5F5' },
  resetText: { color: colors.red, fontWeight: '700', fontSize: 14.5 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  version: { textAlign: 'center', color: colors.faint, fontSize: 12, marginTop: 16 },
});
