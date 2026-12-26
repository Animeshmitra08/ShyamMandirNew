import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormError, NotAllowed, TextField } from '../components/FormFields';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { ChipsSkeleton, MemberProfileSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { Avatar, Button, Chip, InfoRow, Section } from '../components/ui';
import { useAuth, useProfile } from '../context/AuthContext';
import { canManageContent, isProtectedRole, MEMBER_STATUS, reloadMembers, useMemberRequests, useRoles } from '../data/remote';
import { MemberMaster } from '../Services/Api';
import { colors, radius, shadow } from '../theme';
import type { Member } from '../types/Login';
import { apiErrorMessage } from '../utils/apiFormat';
import { mediumDate, timeAgo } from '../utils/format';

/** Review one membership request (`/member-request?id=<guid>`): pick a role and approve, or reject. */
export default function MemberRequestScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const profile = useProfile();
  const { data: requests, loading, error, reload, stale } = useMemberRequests();

  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can review membership requests." />;

  // Approving re-saves the whole member record, which needs the fresh API copy (the on-device cache has no password).
  const request = stale ? undefined : requests?.find((m) => m.id === id);
  if (!request) {
    const waiting = (loading || stale) && !error;
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title="Review Request" subtitle="Membership approval" leading="back" />
        {waiting ? (
          <ScrollView scrollEnabled={false}>
            <MemberProfileSkeleton />
          </ScrollView>
        ) : (
          <View style={styles.center}>
            <Icon name={error ? 'wifi-off' : 'account-check-outline'} size={40} color={colors.faint} />
            <Text style={styles.centerText}>{error ?? 'This request has already been reviewed, or it no longer exists.'}</Text>
            <Pressable onPress={error ? reload : () => router.back()} hitSlop={10}>
              <Text style={styles.link}>{error ? 'Retry' : 'Go back'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }
  return <Review request={request} />;
}

function Review({ request: m }: { request: Member }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: roles, error: rolesError, reload: reloadRoles } = useRoles();
  const [roleId, setRoleId] = useState('');
  const [remark, setRemark] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);

  const role = roles?.find((r) => r.id === roleId);
  const requested = new Date(m.createdOn);
  const hasDate = !Number.isNaN(requested.getTime());

  const save = async (decision: 'approve' | 'reject') => {
    if (busy) return;
    if (decision === 'approve' && !role) return setError('Choose a role for this member before approving.');
    setError(null);
    setBusy(decision);
    try {
      const by = user?.fullname || user?.username || '';
      const note = remark.trim();
      // Send the whole record back (minus the session token) so nothing else is cleared.
      const { token: _token, ...rest } = m;
      // TEMPORARY: saved through the signup endpoint (MemberMaster/Member/WithoutAuth) for now,
      // instead of MemberMaster.post. Switch back once the regular endpoint accepts approvals.
      await MemberMaster.signup({
        ...rest,
        ...(decision === 'approve'
          ? { status: MEMBER_STATUS.active, roleID: role!.id ?? '', roleName: role!.roleName.trim(), apvRemark: note || 'approved' }
          : { status: MEMBER_STATUS.rejected, apvRemark: note ? `rejected: ${note}` : 'rejected' }),
        updatedBy: by,
        updatedOn: new Date().toISOString(),
      });
      await reloadMembers();
      toast(decision === 'approve' ? `${m.fullname} approved as ${role!.roleName.trim()}` : 'Request rejected', decision === 'approve' ? 'account-check' : 'account-cancel');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the decision. Check your connection and try again.'));
    } finally {
      setBusy(null);
    }
  };

  const confirmReject = () =>
    Alert.alert('Reject this request?', `${m.fullname} won’t be able to sign in. ${remark.trim() ? 'Your remark will be saved with the request.' : 'You can add a remark first, explaining why.'}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reject', style: 'destructive', onPress: () => save('reject') },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Review Request" subtitle="Membership approval" leading="back" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {/* Who */}
          <View style={styles.hero}>
            <Avatar name={m.fullname || m.username || '?'} uri={m.images || undefined} size={72} />
            <Text style={styles.name}>{m.fullname || m.username}</Text>
            <Text style={styles.username}>@{m.username}</Text>
            <View style={styles.pending}>
              <Icon name="clock-outline" size={13} color={colors.brown} />
              <Text style={styles.pendingText}>Requested {hasDate ? `${timeAgo(requested.getTime())} · ${mediumDate(requested)}` : 'recently'}</Text>
            </View>
          </View>

          <Section icon="card-account-details-outline" title="Details">
            <InfoRow icon="phone" tint="blue" label="Mobile" value={m.mobileNo} onPress={m.mobileNo ? () => Linking.openURL(`tel:${m.mobileNo}`).catch(() => {}) : undefined} />
            <InfoRow icon="email-outline" tint="rose" label="Email" value={m.email} />
            <InfoRow icon="map-marker-outline" tint="green" label="Address" value={m.address} />
            <InfoRow icon="account-supervisor-outline" tint="violet" label="Father’s / husband’s name" value={m.fathers} />
            <InfoRow icon="gender-male-female" tint="teal" label="Gender" value={m.gender} />
            <InfoRow icon="ring" tint="rose" label="Marital status" value={m.martialStatus} last />
          </Section>

          {/* Decision */}
          <View style={styles.block}>
            <Text style={styles.group}>Role *</Text>
            {roles ? (
              <View style={styles.chips}>
                {roles.map((r) => (
                  <Chip
                    key={r.id ?? r.roleName}
                    label={r.roleName.trim()}
                    icon={isProtectedRole(r.roleName) ? 'shield-crown' : 'check'}
                    selected={r.id === roleId}
                    onPress={() => { setRoleId(r.id ?? ''); setError(null); }}
                  />
                ))}
              </View>
            ) : rolesError ? (
              <Pressable onPress={reloadRoles} hitSlop={8}>
                <Text style={styles.link}>Couldn’t load roles — tap to retry</Text>
              </Pressable>
            ) : (
              <ChipsSkeleton />
            )}
            {role && isProtectedRole(role.roleName) ? (
              <View style={styles.warn}>
                <Icon name="alert-outline" size={16} color={colors.brown} />
                <Text style={styles.warnText}>{role.roleName.trim()} can manage events, sevas, members, roles and approvals.</Text>
              </View>
            ) : null}

            <View style={{ marginTop: 18 }}>
              <TextField label="Remark (optional)" value={remark} onChangeText={setRemark} maxLength={200} multiline placeholder="e.g. Verified with the committee" />
            </View>
            <FormError message={error} />
          </View>
        </ScrollView>

        {/* Actions */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable onPress={confirmReject} disabled={!!busy} style={[styles.reject, busy && { opacity: 0.5 }]} accessibilityRole="button">
            <Icon name="close" size={18} color={colors.red} />
            <Text style={styles.rejectText}>{busy === 'reject' ? 'Rejecting…' : 'Reject'}</Text>
          </Pressable>
          <Button label={busy === 'approve' ? 'Approving…' : 'Approve'} icon="check" onPress={() => save('approve')} loading={busy === 'approve'} disabled={!!busy} style={{ flex: 1 }} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginHorizontal: 16, marginTop: 16, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow(1) },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 10 },
  username: { fontSize: 13, color: colors.muted, marginTop: 2 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, backgroundColor: colors.saffronSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  pendingText: { fontSize: 12, fontWeight: '600', color: colors.brown },
  block: { marginHorizontal: 16, marginTop: 22 },
  group: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  warn: { flexDirection: 'row', gap: 8, marginTop: 12, padding: 10, borderRadius: radius.sm, backgroundColor: colors.creamDeep },
  warnText: { flex: 1, fontSize: 12.5, color: colors.brown, lineHeight: 18 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E9DDD1' },
  reject: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 20, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#F3C6BD', backgroundColor: '#FFF5F3' },
  rejectText: { color: colors.red, fontWeight: '700', fontSize: 15 },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  centerText: { color: colors.inkSoft, fontSize: 14, textAlign: 'center' },
});
