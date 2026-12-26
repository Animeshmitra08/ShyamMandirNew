import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnnouncementCard } from '../components/AnnouncementCard';
import { FormBar, FormError, NotAllowed, TextField } from '../components/FormFields';
import { Icon, type IconName } from '../components/Icon';
import { FormSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { useAuth, useProfile } from '../context/AuthContext';
import { createAnnouncement, deleteAnnouncement, updateAnnouncement, useAnnouncements, type Announcement } from '../data/announcements';
import { canManageContent } from '../data/remote';
import { sendAnnouncementNotification } from '../Services/NotificationServices';
import { colors, radius, shadow } from '../theme';
import { apiErrorMessage } from '../utils/apiFormat';

/** New announcement (no `id`) or edit one (`/announcement-form?id=<guid>`). Admin / President only. */
export default function AnnouncementFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const profile = useProfile();
  const { announcements, data, loading, error, reload } = useAnnouncements();

  if (!canManageContent(profile?.role)) return <NotAllowed message="Only the Admin or President can post announcements." />;
  if (!id) return <AnnouncementForm />;

  // Editing: wait for the list so the announcement can be found.
  if (!data) {
    if (error) return <Message text={error} action="Retry" onPress={reload} />;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <FormBar title="Edit announcement" saving={false} disabled onSave={() => {}} />
        <FormSkeleton groups={[2]} />
      </View>
    );
  }
  const existing = announcements.find((a) => a.id === id);
  if (!existing) return <Message text={loading ? 'Loading…' : 'This announcement could not be found.'} action="Go back" onPress={() => router.back()} />;
  return <AnnouncementForm existing={existing} />;
}

function Message({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.centerText}>{text}</Text>
      <Pressable onPress={onPress} hitSlop={10}>
        <Text style={styles.link}>{action}</Text>
      </Pressable>
    </View>
  );
}

function ToggleRow({ icon, title, sub, value, onChange }: { icon: IconName; title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Icon name={icon} size={20} color={value ? colors.saffron : colors.muted} />
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        <Text style={styles.toggleSub}>{sub}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.saffron, false: '#D9CBBE' }}
        thumbColor={colors.white}
        accessibilityLabel={title}
      />
    </View>
  );
}

function AnnouncementForm({ existing }: { existing?: Announcement }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isEdit = !!existing;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [message, setMessage] = useState(existing?.message ?? '');
  const [important, setImportant] = useState(existing?.important ?? false);
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // "Just now" for the preview of a new announcement, captured once.
  const [openedAt] = useState(() => Date.now());

  const by = { id: user?.id ?? '', name: user?.fullname || user?.username || 'Shyam Mandir' };

  const save = async () => {
    if (busy) return;
    const input = { title: title.trim().replace(/\s+/g, ' '), message: message.trim(), important };
    if (input.title.length < 3) return setError('Enter a title of at least 3 characters.');
    if (!input.message) return setError('Write the announcement message.');

    setError(null);
    setBusy(true);
    try {
      if (existing) {
        await updateAnnouncement(by, existing, input);
      } else {
        await createAnnouncement(by, input);
        if (notify) sendAnnouncementNotification(input); // best-effort, don't wait
      }
      toast(isEdit ? 'Announcement updated' : 'Announcement posted', 'bullhorn');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t save the announcement. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!existing || busy) return;
    Alert.alert('Delete announcement?', `“${existing.title}” will be removed for everyone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteAnnouncement(by, existing);
            toast('Announcement deleted', 'delete');
            router.back();
          } catch (e) {
            setError(apiErrorMessage(e, 'Couldn’t delete the announcement. Try again.'));
            setBusy(false);
          }
        },
      },
    ]);
  };

  // Live preview of how it will look on Home and the list.
  const preview: Announcement = {
    id: existing?.id ?? 'preview',
    title: title.trim() || 'Announcement title',
    message: message.trim() || 'Your message will appear here.',
    important,
    authorName: existing?.authorName ?? by.name,
    createdAt: existing?.createdAt ?? openedAt,
    row: existing?.row ?? ({} as Announcement['row']),
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FormBar title={isEdit ? 'Edit announcement' : 'New announcement'} saving={busy} onSave={save} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <FormError message={error} />
        <TextField
          label="Title"
          value={title}
          onChangeText={(v) => { setError(null); setTitle(v); }}
          maxLength={80}
          placeholder="e.g. Temple closed for renovation on Sunday"
        />
        <TextField
          label="Message"
          value={message}
          onChangeText={(v) => { setError(null); setMessage(v); }}
          maxLength={1000}
          multiline
          placeholder="Share the details devotees need to know…"
          hint={`${message.trim().length}/1000`}
        />

        <View style={styles.card}>
          <ToggleRow icon="pin" title="Mark as important" sub="Pinned to the top and highlighted in red" value={important} onChange={setImportant} />
          {!isEdit ? (
            <>
              <View style={styles.divider} />
              <ToggleRow icon="bell-ring-outline" title="Notify all members" sub="Sends a push notification to every member’s phone" value={notify} onChange={setNotify} />
            </>
          ) : null}
        </View>

        <Text style={styles.group}>Preview</Text>
        <AnnouncementCard a={preview} />

        {isEdit ? (
          <Pressable onPress={remove} disabled={busy} style={[styles.delete, busy && { opacity: 0.5 }]} accessibilityRole="button">
            <Icon name="delete-outline" size={18} color={colors.red} />
            <Text style={styles.deleteText}>Delete announcement</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.lg, marginTop: 6, ...shadow(1) },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  toggleTitle: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  toggleSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#E9DDD1', marginLeft: 46 },
  group: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 20, marginBottom: 10 },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24, paddingVertical: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: '#F3C6BD', backgroundColor: '#FFF5F3' },
  deleteText: { color: colors.red, fontWeight: '700', fontSize: 14 },
  link: { color: colors.saffron, fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.bg },
  centerText: { color: colors.inkSoft, fontSize: 14, textAlign: 'center' },
});
