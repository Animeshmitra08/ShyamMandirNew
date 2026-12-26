import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthBackground, AuthButton, TempleMark } from '../components/AuthUI';
import { Icon, type IconName } from '../components/Icon';
import { toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { memberAccess } from '../data/remote';
import { TEMPLE } from '../data/seed';
import { colors, radius, shadow } from '../theme';
import { apiErrorMessage } from '../utils/apiFormat';
import { mediumDate } from '../utils/format';

/* ------------------------------------------------------------------ *
 * Shown instead of the app to a member who can sign in but isn't
 * approved: pending (status 1), rejected (2) or removed (3). The root
 * layout sends them here and back to the tabs once they're approved.
 * ------------------------------------------------------------------ */

const LOOK = {
  pending: { icon: 'timer-sand' as IconName, color: colors.saffron, bg: colors.saffronSoft, title: 'Approval pending', badge: 'Under review' },
  rejected: { icon: 'close-circle-outline' as IconName, color: colors.red, bg: '#FDE8E6', title: 'Request not approved', badge: 'Not approved' },
  deleted: { icon: 'account-off-outline' as IconName, color: colors.muted, bg: '#F1E8DF', title: 'Membership removed', badge: 'Removed' },
};

export default function ApprovalScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const checkingRef = useRef(false);

  const access = memberAccess(user);
  const state = access === 'active' ? 'pending' : access; // 'active' only flashes before the layout redirects
  const look = LOOK[state];
  const first = (user?.fullname || user?.username || 'Devotee').split(' ')[0];
  const requested = user?.createdOn ? new Date(user.createdOn) : null;
  const hasDate = !!requested && !Number.isNaN(requested.getTime());
  const remark = (user?.apvRemark ?? '').replace(/^\s*(rejected|pending|approved)\s*:?\s*/i, '').trim();

  const check = useCallback(
    async (quiet = false) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setChecking(true);
      try {
        const fresh = await refreshUser();
        setCheckedAt(new Date());
        const now = memberAccess(fresh);
        // Approved: the root layout takes them into the app.
        if (now === 'active') toast(`Approved! Welcome, ${first} 🙏`, 'check-decagram');
        else if (!quiet) toast(now === 'pending' ? 'Still under review — please check back later' : 'Status updated', 'information-outline');
      } catch (e) {
        if (!quiet) toast(apiErrorMessage(e, 'Couldn’t check your status. Try again in a moment.'), 'alert-circle-outline');
      } finally {
        checkingRef.current = false;
        setChecking(false);
      }
    },
    [refreshUser, first],
  );

  // Check quietly on arrival and whenever the app comes back to the foreground.
  useFocusEffect(
    useCallback(() => {
      check(true);
    }, [check]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check(true));
    return () => sub.remove();
  }, [check]);

  // Pending: the hourglass turns slowly; the "review" step pulses.
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (state !== 'pending') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.delay(900),
        Animated.timing(spin, { toValue: 2, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.delay(900),
      ]),
    );
    spin.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [state, spin]);
  const rotate = spin.interpolate({ inputRange: [0, 2], outputRange: ['0deg', '360deg'] });
  const pulse = spin.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2], outputRange: [1, 0.35, 1, 0.35, 1] });

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can sign in again any time to check your status.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { logout(); } },
    ]);

  const steps: { icon: IconName; title: string; sub: string; status: 'done' | 'current' | 'todo' | 'failed' }[] = [
    { icon: 'send-check-outline', title: 'Request sent', sub: hasDate ? mediumDate(requested!) : 'Received by the temple', status: 'done' },
    {
      icon: state === 'pending' ? 'account-search-outline' : 'close',
      title: state === 'pending' ? 'Committee review' : state === 'rejected' ? 'Not approved' : 'Removed',
      sub: state === 'pending' ? 'The Admin or President is checking your details' : 'Decided by the temple committee',
      status: state === 'pending' ? 'current' : 'failed',
    },
    { icon: 'home-heart', title: 'Full access', sub: 'Events, seva, community and more', status: 'todo' },
  ];

  return (
    <AuthBackground>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <TempleMark size={40} />
          <Text style={styles.temple}>{TEMPLE.nameHi}</Text>
        </View>

        <View style={styles.card}>
          <Animated.View style={[styles.badgeIcon, { backgroundColor: look.bg }, state === 'pending' && { transform: [{ rotate }] }]}>
            <Icon name={look.icon} size={40} color={look.color} />
          </Animated.View>
          <View style={[styles.statusPill, { backgroundColor: look.bg }]}>
            <Text style={[styles.statusPillText, { color: look.color }]}>{look.badge}</Text>
          </View>
          <Text style={styles.title}>{look.title}</Text>
          <Text style={styles.body}>
            {state === 'pending'
              ? `Namaste ${first} 🙏 Your membership request is with the temple committee. You’ll get full access as soon as it’s approved.`
              : state === 'rejected'
                ? `Namaste ${first}. The temple committee couldn’t approve your membership request this time.`
                : `Namaste ${first}. This membership is no longer active.`}
          </Text>

          {remark && state !== 'pending' ? (
            <View style={styles.remark}>
              <Icon name="message-text-outline" size={16} color={colors.brown} />
              <View style={{ flex: 1 }}>
                <Text style={styles.remarkLabel}>Committee’s note</Text>
                <Text style={styles.remarkText}>{remark}</Text>
              </View>
            </View>
          ) : null}

          {/* Timeline */}
          <View style={styles.timeline}>
            {steps.map((st, i) => {
              const done = st.status === 'done';
              const current = st.status === 'current';
              const failed = st.status === 'failed';
              const dotColor = done ? colors.green : current ? colors.saffron : failed ? colors.red : colors.faint;
              return (
                <View key={st.title} style={styles.tlRow}>
                  <View style={styles.tlRail}>
                    <Animated.View style={[styles.tlDot, { backgroundColor: done || current || failed ? dotColor : colors.white, borderColor: dotColor }, current && { opacity: pulse }]}>
                      <Icon name={done ? 'check' : st.icon} size={14} color={done || current || failed ? colors.white : colors.faint} />
                    </Animated.View>
                    {i < steps.length - 1 ? <View style={[styles.tlLine, done && { backgroundColor: colors.green }]} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 16 : 0 }}>
                    <Text style={[styles.tlTitle, st.status === 'todo' && { color: colors.muted }]}>{st.title}</Text>
                    <Text style={styles.tlSub}>{st.sub}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* What they submitted */}
          <View style={styles.details}>
            <Detail icon="account-outline" label="Name" value={user?.fullname} />
            <Detail icon="at" label="Username" value={user?.username} />
            <Detail icon="phone-outline" label="Mobile" value={user?.mobileNo} />
          </View>

          <View style={{ marginTop: 18 }}>
            <AuthButton label={state === 'pending' ? 'Check status' : 'Check again'} icon="refresh" onPress={() => check(false)} loading={checking} />
          </View>
          <Text style={styles.checked}>
            {checkedAt ? `Last checked at ${checkedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : 'We check automatically each time you open the app.'}
          </Text>
          {state !== 'pending' ? <Text style={styles.help}>Please contact the temple committee if you have questions.</Text> : null}
        </View>

        <Pressable onPress={confirmSignOut} style={styles.signOut} accessibilityRole="button">
          <Icon name="logout" size={17} color={colors.brown} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </AuthBackground>
  );
}

function Detail({ icon, label, value }: { icon: IconName; label: string; value?: string }) {
  return (
    <View style={styles.detail}>
      <Icon name={icon} size={16} color={colors.muted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>{value || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 20, justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 18 },
  temple: { fontSize: 17, fontWeight: '800', color: colors.brown },

  card: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(242,140,40,0.15)', padding: 22, ...shadow(3) },
  badgeIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  statusPill: { marginTop: 14, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill },
  statusPillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  title: { fontSize: 23, fontWeight: '800', color: colors.ink, marginTop: 8, textAlign: 'center' },
  body: { fontSize: 14, color: colors.inkSoft, lineHeight: 21, textAlign: 'center', marginTop: 8 },

  remark: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: 16, padding: 12, borderRadius: radius.md, backgroundColor: colors.creamDeep },
  remarkLabel: { fontSize: 11.5, fontWeight: '800', color: colors.brownInk, textTransform: 'uppercase', letterSpacing: 0.6 },
  remarkText: { fontSize: 13.5, color: colors.ink, marginTop: 2, lineHeight: 19 },

  timeline: { alignSelf: 'stretch', marginTop: 20, padding: 14, borderRadius: radius.lg, backgroundColor: colors.cream },
  tlRow: { flexDirection: 'row', gap: 12 },
  tlRail: { alignItems: 'center', width: 28 },
  tlDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tlLine: { flex: 1, width: 2, marginVertical: 3, borderRadius: 1, backgroundColor: '#EBDCCB' },
  tlTitle: { fontSize: 14.5, fontWeight: '700', color: colors.ink, marginTop: 4 },
  tlSub: { fontSize: 12.5, color: colors.muted, marginTop: 1 },

  details: { alignSelf: 'stretch', marginTop: 14, gap: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailLabel: { width: 76, fontSize: 13, color: colors.muted },
  detailValue: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.ink },

  checked: { fontSize: 12, color: colors.muted, marginTop: 10, textAlign: 'center' },
  help: { fontSize: 12.5, color: colors.inkSoft, marginTop: 6, textAlign: 'center' },

  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', marginTop: 18, paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: '#EBD3BA' },
  signOutText: { color: colors.brown, fontWeight: '700', fontSize: 14 },
});
