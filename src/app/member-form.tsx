import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateTimeField, Field, FormBar, FormError, ImageField, NotAllowed, TextField } from '../components/FormFields';
import { ChipsSkeleton, FormSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { Chip } from '../components/ui';
import { useAuth, useProfile } from '../context/AuthContext';
import { canManageContent, MEMBER_STATUS, reloadMembers, useAllMembers, useRoles } from '../data/remote';
import { fileUploadApi, MemberMaster } from '../Services/Api';
import { colors } from '../theme';
import type { Member } from '../types/Login';
import { apiErrorMessage, toApiDate } from '../utils/apiFormat';

const GENDERS = ['Male', 'Female', 'Other'];
const MARITAL = ['Unmarried', 'Married', 'Widowed'];

/** Add a member (no `id` param) or edit one (`/member-form?id=<guid>`). Admin / President only. */
export default function MemberFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const profile = useProfile();
  // Includes pending requests, so a new member can't take a username someone has already asked for.
  const { data: members, loading, error, reload, stale } = useAllMembers();

  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can add or edit members." />;
  if (!id) return <MemberForm members={members ?? []} />;

  // The on-device cache has no password field, so editing waits for the fresh API copy.
  const existing = stale ? undefined : members?.find((m) => m.id === id);
  if (!existing) {
    if ((loading || stale) && !error) {
      return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <FormBar title="Edit member" saving={false} disabled onSave={() => {}} />
          <ScrollView scrollEnabled={false}>
            <FormSkeleton groups={[4, 3]} />
          </ScrollView>
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <Text style={styles.centerText}>{error ?? 'This member could not be found.'}</Text>
        <Pressable onPress={error ? reload : () => router.back()} hitSlop={10}>
          <Text style={styles.link}>{error ? 'Retry' : 'Go back'}</Text>
        </Pressable>
      </View>
    );
  }
  return <MemberForm members={members ?? []} existing={existing} />;
}

const parseDate = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

function MemberForm({ members, existing }: { members: Member[]; existing?: Member }) {
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const { data: roles, loading: rolesLoading, error: rolesError, reload: reloadRoles } = useRoles();
  const isEdit = !!existing;

  const [fullname, setFullname] = useState(existing?.fullname ?? '');
  const [username, setUsername] = useState(existing?.username ?? '');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState(existing?.mobileNo ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [fathers, setFathers] = useState(existing?.fathers ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [gender, setGender] = useState(existing?.gender ?? '');
  const [marital, setMarital] = useState(existing?.martialStatus ?? '');
  const [roleId, setRoleId] = useState(existing?.roleID ?? '');
  const [joining, setJoining] = useState<Date | null>(parseDate(existing?.joiningDate) ?? (isEdit ? null : new Date()));
  const [annual, setAnnual] = useState(existing?.annualPayment ? String(existing.annualPayment) : '');
  // The saved photo's API filename, or a newly picked local file URI that still needs uploading.
  const [photo, setPhoto] = useState<string | null>(existing?.images || null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const clear = () => setError(null);
  const selectedRole = roles?.find((r) => r.id === roleId) ?? roles?.find((r) => r.roleName.trim().toUpperCase() === existing?.roleName?.trim().toUpperCase());

  const save = async () => {
    if (saving) return;
    const uname = username.trim();
    if (fullname.trim().length < 2) return setError('Enter the member’s full name.');
    if (uname.length < 3 || /\s/.test(uname)) return setError('Username must be at least 3 characters, with no spaces.');
    if (members.some((m) => m.id !== existing?.id && m.username?.trim().toLowerCase() === uname.toLowerCase())) {
      return setError('That username is already taken.');
    }
    if (!isEdit && password.length < 6) return setError('Set a password of at least 6 characters.');
    if (isEdit && password && password.length < 6) return setError('New password must be at least 6 characters.');
    if (!/^\d{10}$/.test(mobile)) return setError('Mobile number must be 10 digits.');
    if (email && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address, or leave it empty.');
    if (!selectedRole) return setError('Choose a role.');

    setError(null);
    setSaving(true);
    try {
      let images = photo ?? '';
      if (photo && photo !== existing?.images) images = (await fileUploadApi.post(photo)).fileName;

      const by = user?.fullname || user?.username || '';
      const now = new Date().toISOString();
      const fields: Partial<Member> = {
        fullname: fullname.trim(),
        username: uname,
        mobileNo: mobile,
        email: email.trim(),
        fathers: fathers.trim(),
        address: address.trim(),
        gender,
        martialStatus: marital,
        roleID: selectedRole.id ?? '',
        roleName: selectedRole.roleName.trim(),
        joiningDate: joining ? toApiDate(joining) : '',
        annualPayment: annual,
        images,
        ...(password ? { password } : null),
      };

      if (existing && existing.id === user?.id) {
        // Editing yourself: go through the session so the signed-in profile updates too.
        await updateUser(fields);
      } else if (existing) {
        const { token: _token, ...rest } = existing;
        await MemberMaster.post({ ...rest, ...fields, updatedBy: by, updatedOn: now });
      } else {
        await MemberMaster.post({ ...fields, password, createdBy: by, createdOn: now, updatedBy: by, updatedOn: now, status: MEMBER_STATUS.active });
      }
      await reloadMembers();
      toast(isEdit ? 'Member updated' : 'Member added', 'account-check');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the member. Check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FormBar title={isEdit ? 'Edit member' : 'Add member'} saving={saving} onSave={save} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <FormError message={error} />

        <Text style={styles.group}>Account</Text>
        <TextField label="Full name" value={fullname} onChangeText={(v) => { clear(); setFullname(v); }} maxLength={40} autoCapitalize="words" />
        <TextField label="Username" value={username} onChangeText={(v) => { clear(); setUsername(v); }} maxLength={30} autoCapitalize="none" autoCorrect={false} hint="Used to sign in." />
        <TextField
          label={isEdit ? 'New password (optional)' : 'Password'}
          value={password}
          onChangeText={(v) => { clear(); setPassword(v); }}
          secureTextEntry
          autoCapitalize="none"
          maxLength={40}
          hint={isEdit ? 'Leave empty to keep the current password.' : 'Share this with the member so they can sign in.'}
        />
        <Field label="Role">
          {rolesLoading && !roles ? (
            <ChipsSkeleton />
          ) : rolesError ? (
            <Pressable onPress={reloadRoles} hitSlop={8}>
              <Text style={styles.link}>Couldn’t load roles — tap to retry</Text>
            </Pressable>
          ) : (
            <View style={styles.chips}>
              {(roles ?? []).map((r) => (
                <Chip key={r.id ?? r.roleName} label={r.roleName} selected={selectedRole?.roleName === r.roleName} onPress={() => { clear(); setRoleId(r.id ?? ''); }} />
              ))}
            </View>
          )}
        </Field>

        <Text style={styles.group}>Contact</Text>
        <TextField label="Mobile" value={mobile} onChangeText={(v) => { clear(); setMobile(v.replace(/\D/g, '')); }} keyboardType="phone-pad" maxLength={10} />
        <TextField label="Email (optional)" value={email} onChangeText={(v) => { clear(); setEmail(v); }} keyboardType="email-address" autoCapitalize="none" maxLength={60} />
        <TextField label="Address (optional)" value={address} onChangeText={setAddress} maxLength={120} multiline />

        <Text style={styles.group}>Personal</Text>
        <TextField label="Father’s name (optional)" value={fathers} onChangeText={setFathers} maxLength={40} autoCapitalize="words" />
        <Field label="Gender">
          <View style={styles.chips}>
            {GENDERS.map((g) => <Chip key={g} label={g} selected={gender === g} onPress={() => setGender(g)} />)}
          </View>
        </Field>
        <Field label="Marital status">
          <View style={styles.chips}>
            {MARITAL.map((g) => <Chip key={g} label={g} selected={marital === g} onPress={() => setMarital(g)} />)}
          </View>
        </Field>

        <Text style={styles.group}>Membership</Text>
        <DateTimeField label="Joining date" mode="date" value={joining} onChange={setJoining} />
        <TextField label="Annual seva (₹, optional)" value={annual} onChangeText={(v) => setAnnual(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={7} />
        <ImageField label="Photo" uri={photo} onChange={setPhoto} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  group: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 6, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.bg },
  centerText: { color: colors.inkSoft, fontSize: 14, textAlign: 'center' },
});
