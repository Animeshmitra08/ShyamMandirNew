import { router, useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileView } from '../../components/ProfileView';
import { RemoteState } from '../../components/RemoteState';
import { HeaderIconButton, ScreenHeader } from '../../components/ScreenHeader';
import { MemberProfileSkeleton } from '../../components/Skeleton';
import { toast } from '../../components/Toast';
import { Button, EmptyState, InfoRow, Section } from '../../components/ui';
import { useProfile } from '../../context/AuthContext';
import { canManageContent, useMembers } from '../../data/remote';
import { colors } from '../../theme';
import { inr, mediumDate, tenure } from '../../utils/format';

const open = (url: string) => Linking.openURL(url).catch(() => toast('No app available to open this', 'alert-circle-outline'));
const mapsUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const dateOrDash = (iso: string) => (iso && !Number.isNaN(new Date(iso).getTime()) ? mediumDate(new Date(iso)) : '—');

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, loading, error, reload } = useMembers();
  const canManage = canManageContent(useProfile()?.role);
  const m = data?.find((x) => x.id === id);

  if (!m) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenHeader title="Member Profile" leading="back" />
        <RemoteState
          loading={loading && !data}
          error={error}
          onRetry={reload}
          skeleton={<MemberProfileSkeleton />}
          empty={<EmptyState icon="account-question-outline" title="Member not found" message="This member may have been removed." />}
        />
      </View>
    );
  }

  const joined = m.joiningDate || m.createdOn;

  return (
    <ProfileView
      title="Member Profile"
      subtitle="Shyam Mandir member"
      name={m.fullname}
      avatar={m.images || undefined}
      roleLabel={(m.roleName || 'Member').toUpperCase()}
      roleIcon="shield-account"
      showBack
      scrollKey="member"
      headerRight={
        canManage ? (
          <HeaderIconButton icon="account-edit-outline" label="Edit member" onPress={() => router.push({ pathname: '/member-form', params: { id: m.id } })} />
        ) : undefined
      }
      bottomSpace={110 + insets.bottom}
      stats={[
        { value: joined ? tenure(joined) : '—', label: 'Tenure' },
        { value: dateOrDash(joined), label: 'Member Since' },
        { value: inr(Number(m.annualPayment) || 0, true), label: 'Annual Seva' },
      ]}
      footer={
        m.mobileNo ? (
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button label="Call" icon="phone-outline" variant="outline" style={{ flex: 1 }} onPress={() => open(`tel:${m.mobileNo}`)} />
            <Button label="Message" icon="message-text-outline" style={{ flex: 1 }} onPress={() => open(`sms:${m.mobileNo}`)} />
          </View>
        ) : undefined
      }
    >
      <Section icon="card-account-phone-outline" title="Contact">
        <InfoRow icon="phone" tint="blue" label="Mobile" value={m.mobileNo} onPress={m.mobileNo ? () => open(`tel:${m.mobileNo}`) : undefined} />
        <InfoRow icon="email-outline" tint="rose" label="Email" value={m.email} onPress={m.email ? () => open(`mailto:${m.email}`) : undefined} />
        <InfoRow icon="map-marker-outline" tint="green" label="Address" value={m.address} onPress={m.address ? () => open(mapsUrl(m.address)) : undefined} last />
      </Section>
      <Section icon="card-account-details-outline" title="Personal Details">
        <InfoRow icon="account-supervisor-outline" tint="violet" label="Father’s name" value={m.fathers} />
        <InfoRow icon="gender-male-female" tint="teal" label="Gender" value={m.gender} />
        <InfoRow icon="ring" tint="rose" label="Marital status" value={m.martialStatus} />
        <InfoRow icon="calendar-check-outline" tint="orange" label="Joining date" value={dateOrDash(joined)} />
        <InfoRow icon="card-account-details-outline" tint="brown" label="Member ID" value={m.memberID ? String(m.memberID) : ''} last />
      </Section>
    </ProfileView>
  );
}

const styles = StyleSheet.create({
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(250,246,241,0.97)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
