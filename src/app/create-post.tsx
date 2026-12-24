import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormError } from '../components/FormFields';
import { Icon } from '../components/Icon';
import { toast } from '../components/Toast';
import { Avatar } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { createPost } from '../data/posts';
import { colors, radius } from '../theme';
import { apiErrorMessage } from '../utils/apiFormat';

const MAX_PHOTOS = 4;

export default function CreatePost() {
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const name = profile?.name ?? 'Devotee';
  const [caption, setCaption] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canPost = (caption.trim().length > 0 || images.length > 0) && !saving;

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - images.length,
      quality: 0.8,
    });
    if (!res.canceled) setImages((prev) => [...prev, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      toast('Allow camera access in Settings to take a photo', 'camera-off');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setImages((prev) => [...prev, res.assets[0].uri].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    if (!canPost || !profile || saving) return;
    setError(null);
    setSaving(true);
    try {
      await createPost({ id: profile.id, name: profile.name, role: profile.role }, caption, images);
      toast('Post shared with the community', 'check-circle');
      router.back();
    } catch (e) {
      setError(apiErrorMessage(e, 'Couldn’t share your post. Check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>New post</Text>
        <Pressable onPress={submit} disabled={!canPost} style={[styles.post, !canPost && { opacity: saving ? 0.7 : 0.4 }]} accessibilityLabel="Share post">
          {saving ? <ActivityIndicator size="small" color={colors.white} /> : <Text style={styles.postText}>Share</Text>}
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {saving ? <Text style={styles.status}>{images.length ? `Uploading ${images.length} photo${images.length === 1 ? '' : 's'}…` : 'Sharing…'}</Text> : null}
        <FormError message={error} />
        <View style={styles.author}>
          <Avatar name={name} uri={profile?.avatar} size={42} />
          <View>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.audience}>Visible to the mandir community</Text>
          </View>
        </View>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="Share a darshan, a bhajan line, or a thought… 🙏"
          placeholderTextColor={colors.faint}
          multiline
          autoFocus
          maxLength={1000}
          style={styles.input}
        />
        {images.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 6 }}>
            {images.map((uri) => (
              <View key={uri}>
                <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
                <Pressable onPress={() => setImages((p) => p.filter((x) => x !== uri))} style={styles.remove} hitSlop={8} accessibilityLabel="Remove photo">
                  <Icon name="close" size={14} color={colors.white} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}
        <Text style={styles.count}>{images.length}/{MAX_PHOTOS} photos · {caption.length}/1000</Text>
      </ScrollView>
      <View style={[styles.tools, { paddingBottom: insets.bottom + 10 }]}>
        <Pressable onPress={pick} disabled={images.length >= MAX_PHOTOS} style={[styles.tool, images.length >= MAX_PHOTOS && { opacity: 0.4 }]}>
          <Icon name="image-plus" size={22} color={colors.green} />
          <Text style={styles.toolText}>Photos</Text>
        </Pressable>
        <Pressable onPress={takePhoto} disabled={images.length >= MAX_PHOTOS} style={[styles.tool, images.length >= MAX_PHOTOS && { opacity: 0.4 }]}>
          <Icon name="camera-outline" size={22} color={colors.ember} />
          <Text style={styles.toolText}>Camera</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cancel: { fontSize: 15, color: colors.inkSoft },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  post: { backgroundColor: colors.saffron, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 8 },
  postText: { color: colors.white, fontWeight: '700' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  audience: { fontSize: 12, color: colors.muted, marginTop: 1 },
  input: { fontSize: 17, color: colors.ink, minHeight: 140, textAlignVertical: 'top', marginTop: 14, lineHeight: 24 },
  thumb: { width: 110, height: 110, borderRadius: 14 },
  remove: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 12, color: colors.faint, marginTop: 10 },
  status: { fontSize: 13, color: colors.brownInk, fontWeight: '600', marginBottom: 10 },
  tools: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cream, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  toolText: { fontSize: 14, fontWeight: '600', color: colors.inkSoft },
});
