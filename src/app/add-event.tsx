import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateTimeField, FormBar, FormError, ImageField, NotAllowed, TextField } from '../components/FormFields';
import { toast } from '../components/Toast';
import { useAuth, useProfile } from '../context/AuthContext';
import { canManageContent, reloadEvents } from '../data/remote';
import { EventsApi, fileUploadApi } from '../Services/Api';
import { colors } from '../theme';
import { apiErrorMessage, toApiDate, toApiTime } from '../utils/apiFormat';

export default function AddEventScreen() {
  const profile = useProfile();
  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can add events." />;
  return <AddEventForm />;
}

function AddEventForm() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [venue, setVenue] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [contact, setContact] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const save = async () => {
    if (saving) return;
    if (name.trim().length < 3) return setError('Enter an event name.');
    if (!date) return setError('Choose the event date.');
    if (!start) return setError('Choose a start time.');
    if (end && toApiTime(end) <= toApiTime(start)) return setError('End time must be after the start time.');
    if (contact && !/^\d{10}$/.test(contact)) return setError('Contact number must be 10 digits.');

    setError(null);
    setSaving(true);
    try {
      const imageName = image ? (await fileUploadApi.post(image)).fileName : '';
      const by = user?.fullname || user?.username || '';
      const now = new Date().toISOString();
      await EventsApi.post({
        eventName: name.trim(),
        description: description.trim(),
        image: imageName,
        eventDate: toApiDate(date),
        startTime: toApiTime(start),
        endTime: end ? toApiTime(end) : '',
        venue: venue.trim() || 'Shyam Mandir',
        organizer: organizer.trim(),
        contactNumber: contact,
        createdBy: by,
        createdOn: now,
        updatedBy: by,
        updatedOn: now,
        status: 0,
      });
      await reloadEvents();
      toast('Event added', 'calendar-check');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the event. Check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  };

  const clear = () => setError(null);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FormBar title="Add event" saving={saving} onSave={save} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <FormError message={error} />
        <TextField label="Event name" value={name} onChangeText={(v) => { clear(); setName(v); }} maxLength={80} placeholder="e.g. Phalgun Mela Bhajan Sandhya" />
        <TextField label="Description" value={description} onChangeText={setDescription} maxLength={600} multiline placeholder="What is happening, who should attend…" />
        <DateTimeField label="Date" mode="date" value={date} minimumDate={today} onChange={(d) => { clear(); setDate(d); }} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <DateTimeField label="Start time" mode="time" value={start} onChange={(d) => { clear(); setStart(d); }} />
          </View>
          <View style={{ flex: 1 }}>
            <DateTimeField label="End time (optional)" mode="time" value={end} onChange={(d) => { clear(); setEnd(d); }} />
          </View>
        </View>
        <TextField label="Venue" value={venue} onChangeText={setVenue} maxLength={80} placeholder="Shyam Mandir" />
        <TextField label="Organizer" value={organizer} onChangeText={setOrganizer} maxLength={60} placeholder="e.g. Mandir Committee" />
        <TextField label="Contact number" value={contact} onChangeText={(v) => { clear(); setContact(v.replace(/\D/g, '')); }} keyboardType="phone-pad" maxLength={10} placeholder="10-digit mobile" />
        <ImageField label="Photo" uri={image} onChange={setImage} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
