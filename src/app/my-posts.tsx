import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, FlatList, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsSheet } from '../components/CommentsSheet';
import { ImageViewer } from '../components/ImageViewer';
import { PostCard, sharePost } from '../components/PostCard';
import { ScreenHeader, HeaderIconButton } from '../components/ScreenHeader';
import { toast } from '../components/Toast';
import { EmptyState } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { deletePost, useStore } from '../store';
import type { Post } from '../types';

export default function MyPosts() {
  const insets = useSafeAreaInsets();
  const all = useStore((s) => s.posts);
  const me = useProfile();
  const posts = all.filter((p) => !!me && p.authorId === me.id);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);

  const confirmDelete = (p: Post) =>
    Alert.alert('Delete this post?', 'It will be removed from the community feed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deletePost(p.id); toast('Post deleted', 'delete-outline'); } },
    ]);

  const openMenu = (p: Post) => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Share', 'Delete post', 'Cancel'], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
        (i) => (i === 0 ? sharePost(p) : i === 1 ? confirmDelete(p) : undefined),
      );
    } else {
      Alert.alert('Post options', undefined, [
        { text: 'Share', onPress: () => sharePost(p) },
        { text: 'Delete post', style: 'destructive', onPress: () => confirmDelete(p) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="My Posts" subtitle={`${posts.length} shared moment${posts.length === 1 ? '' : 's'}`} leading="back" right={<HeaderIconButton icon="plus" label="Create post" onPress={() => router.push('/create-post')} />} />
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 + insets.bottom }}
        renderItem={({ item }) => (
          <PostCard post={item} onComments={() => setCommentsFor(item.id)} onOpenImage={(i) => setViewer({ images: item.images, index: i })} onMore={() => openMenu(item)} />
        )}
        ListEmptyComponent={<EmptyState icon="image-plus" title="You haven’t posted yet" message="Share a darshan photo or a moment from the mandir with the community." actionLabel="Create post" onAction={() => router.push('/create-post')} />}
      />
      <CommentsSheet postId={commentsFor} onClose={() => setCommentsFor(null)} />
      <ImageViewer images={viewer?.images ?? []} index={viewer ? viewer.index : null} onClose={() => setViewer(null)} />
    </View>
  );
}
