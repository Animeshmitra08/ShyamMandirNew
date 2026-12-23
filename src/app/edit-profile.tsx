import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from '../components/Toast';
import { Chip } from '../components/ui';
import { useAuth, useProfile } from '../context/AuthContext';
import { colors, radius } from '../theme';
import type { Profile } from '../types';

type Field = { key: keyof Profile; label: string; keyboard?: KeyboardTypeOptions; max?: number };
const FIELDS: Field[] = [
  { key: 'name', label: 'Full name', max: 40 },
  { key: 'mobile', label: 'Mobile', keyboard: 'phone-pad', max: 10 },
  { key: 'email', label: 'Email', keyboard: 'email-address', max: 60 },
  { key: 'address', label: 'Address', max: 120 },
  { key: 'fatherName', label: 'Father’s name', max: 40 },
];

export default function EditProfile() {
  const profile = useProfile();
  if (!profile) return null;
  return <EditProfileForm profile={profile} />;
}

function EditProfileForm({ profile }: { profile: Profile }) {
  const insets = useSafeAreaInsets();
  const { updateUser } = useAuth();
  const [draft, setDraft] = useState<Profile>(profile);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof Profile, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    if (saving) return;
    if (draft.name.trim().length < 2) return setError('Enter your full name.');
    if (!/^\d{10}$/.test(draft.mobile)) return setError('Mobile number must be 10 digits.');
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email)) return setError('Enter a valid email address, or leave it empty.');
    setSaving(true);
    try {
      await updateUser({
        fullname: draft.name.trim(),
        mobileNo: draft.mobile,
        email: draft.email.trim(),
        address: draft.address.trim(),
        fathers: draft.fatherName.trim(),
        gender: draft.gender,
        martialStatus: draft.maritalStatus,
      });
      toast('Profile updated', 'account-check');
      router.back();
    } catch (e: any) {
      setError(typeof e === 'string' ? e : e?.message ?? 'Couldn’t save your profile. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Edit profile</Text>
        <Pressable onPress={save} disabled={saving} style={[styles.save, saving && { opacity: 0.6 }]} accessibilityLabel="Save changes">
          <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {FIELDS.map((f) => (
          <View key={f.key} style={{ marginBottom: 14 }}>
            <Text style={styles.label}>{f.label}</Text>
            <TextInput
              value={String(draft[f.key] ?? '')}
              onChangeText={(v) => { setError(null); set(f.key, v); }}
              keyboardType={f.keyboard}
              maxLength={f.max}
              autoCapitalize={f.keyboard === 'email-address' ? 'none' : 'words'}
              style={styles.input}
              placeholderTextColor={colors.faint}
            />
          </View>
        ))}
        <Text style={styles.label}>Gender</Text>
        <View style={styles.chips}>
          {['Male', 'Female', 'Other'].map((g) => <Chip key={g} label={g} selected={draft.gender === g} onPress={() => set('gender', g)} />)}
        </View>
        <Text style={[styles.label, { marginTop: 14 }]}>Marital status</Text>
        <View style={styles.chips}>
          {['Unmarried', 'Married', 'Widowed'].map((g) => <Chip key={g} label={g} selected={draft.maritalStatus === g} onPress={() => set('maritalStatus', g)} />)}
        </View>
        <Text style={styles.note}>Username and member ID are assigned by the temple office.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cancel: { fontSize: 15, color: colors.inkSoft },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  save: { backgroundColor: colors.saffron, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 8 },
  saveText: { color: colors.white, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
  input: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: '#EADCCD', backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 15, color: colors.ink },
  chips: { flexDirection: 'row', gap: 8 },
  error: { backgroundColor: '#FFF0F0', color: colors.red, padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13.5, fontWeight: '600' },
  note: { fontSize: 12, color: colors.muted, marginTop: 22, textAlign: 'center' },
});
