import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateTimeField, Field, FormBar, FormError, ImageField, NotAllowed, TextField } from '../components/FormFields';
import { toast } from '../components/Toast';
import { Chip } from '../components/ui';
import { useAuth, useProfile } from '../context/AuthContext';
import { canManageContent, reloadSevas } from '../data/remote';
import { fileUploadApi, ServiceApi } from '../Services/Api';
import { colors } from '../theme';
import { apiErrorMessage, toApiTime } from '../utils/apiFormat';

/** Stored in ServiceJsonData.sevaCategory; the Seva tab puts anything containing "arjit" under Arjita. */
const CATEGORIES = [
  { key: 'Nitya Seva', hint: 'Daily ritual at a fixed time' },
  { key: 'Arjita Seva', hint: 'Devotees sponsor it for a chosen date' },
] as const;
type Category = (typeof CATEGORIES)[number]['key'];

const hhmm = (d: Date) => toApiTime(d).slice(0, 5);

export default function AddSevaScreen() {
  const profile = useProfile();
  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can add sevas." />;
  return <AddSevaForm />;
}

function AddSevaForm() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Nitya Seva');
  const [pandit, setPandit] = useState('');
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [amount, setAmount] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    if (name.trim().length < 3) return setError('Enter a seva name.');
    if (!start) return setError('Choose the seva start time.');
    if (end && hhmm(end) <= hhmm(start)) return setError('End time must be after the start time.');
    if (!/^\d+$/.test(amount) || Number(amount) <= 0) return setError('Enter the donation amount in rupees.');

    setError(null);
    setSaving(true);
    try {
      const imageName = image ? (await fileUploadApi.post(image)).fileName : '';
      await ServiceApi.post({
        ServiceName: name.trim(),
        ServiceDescription: description.trim(),
        ServiceImage: imageName,
        ServiceJsonData: {
          sevaTitle: title.trim() || name.trim(),
          pandit: pandit.trim(),
          // Same "HH:mm - HH:mm" shape the Seva screen parses into "09:00 AM – 10:00 AM".
          timing: end ? `${hhmm(start)} - ${hhmm(end)}` : hhmm(start),
          sevaCategory: category,
          donationAmount: amount,
        },
        CreatedBy: user?.fullname || user?.username || '',
        CreatedOn: new Date().toISOString(),
        Status: 0,
      });
      await reloadSevas();
      toast('Seva added', 'hand-heart');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the seva. Check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  };

  const clear = () => setError(null);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FormBar title="Add seva" saving={saving} onSave={save} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <FormError message={error} />
        <Field label="Type" hint={CATEGORIES.find((c) => c.key === category)?.hint}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {CATEGORIES.map((c) => (
              <Chip key={c.key} label={c.key} selected={category === c.key} onPress={() => setCategory(c.key)} />
            ))}
          </View>
        </Field>
        <TextField label="Seva name" value={name} onChangeText={(v) => { clear(); setName(v); }} maxLength={60} placeholder="e.g. Mangla Aarti" />
        <TextField label="Short title (optional)" value={title} onChangeText={setTitle} maxLength={30} placeholder="Shown on the seva card" hint="Leave empty to use the seva name." />
        <TextField label="Description" value={description} onChangeText={setDescription} maxLength={400} multiline placeholder="What the seva includes…" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <DateTimeField label="Start time" mode="time" value={start} onChange={(d) => { clear(); setStart(d); }} />
          </View>
          <View style={{ flex: 1 }}>
            <DateTimeField label="End time (optional)" mode="time" value={end} onChange={(d) => { clear(); setEnd(d); }} />
          </View>
        </View>
        <TextField label="Pandit (optional)" value={pandit} onChangeText={setPandit} maxLength={50} placeholder="Who performs the seva" />
        <TextField label="Donation amount (₹)" value={amount} onChangeText={(v) => { clear(); setAmount(v.replace(/\D/g, '')); }} keyboardType="number-pad" maxLength={7} placeholder="e.g. 501" />
        <ImageField label="Photo" uri={image} onChange={setImage} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
