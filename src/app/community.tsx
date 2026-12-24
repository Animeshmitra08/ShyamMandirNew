import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsSheet } from '../components/CommentsSheet';
import { Icon } from '../components/Icon';
import { ImageViewer } from '../components/ImageViewer';
import { PostCard } from '../components/PostCard';
import { RemoteState } from '../components/RemoteState';
import { ScreenHeader } from '../components/ScreenHeader';
import { PhotoGridSkeleton, PostListSkeleton } from '../components/Skeleton';
import { EmptyState, HeaderBadge, PillTabs, PressableScale } from '../components/ui';
import { useProfile } from '../context/AuthContext';
import { img } from '../data/images';
import { usePosts } from '../data/posts';
import { colors, gradients, shadow } from '../theme';
import { LinearGradient } from 'expo-linear-gradient';

type Tab = 'feed' | 'gallery';

export default function Community() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const profile = useProfile();
  const { posts, loading, error, reload } = usePosts(profile?.id);
  const [tab, setTab] = useState<Tab>(params.tab === 'gallery' ? 'gallery' : 'feed');
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);

  const allImages = useMemo(() => posts.flatMap((p) => p.images), [posts]);
  const tile = (width - 16 * 2 - 8 * 2) / 3;
  const firstLoad = loading && posts.length === 0;
  const refreshControl = <RefreshControl refreshing={loading && posts.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Community" subtitle="Moments of devotion, shared together" leading="back" right={<HeaderBadge icon="image-multiple" value={posts.length} />}>
        <PillTabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'feed', label: 'Feed', icon: 'view-agenda-outline' },
            { key: 'gallery', label: 'Gallery', icon: 'view-grid-outline' },
          ]}
        />
      </ScreenHeader>

      {tab === 'feed' ? (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 110 + insets.bottom }}
          refreshControl={refreshControl}
          renderItem={({ item }) => (
            <PostCard post={item} onComments={() => setCommentsFor(item.id)} onOpenImage={(i) => setViewer({ images: item.images, index: i })} />
          )}
          ListEmptyComponent={
            <RemoteState
              loading={firstLoad}
              error={error}
              onRetry={reload}
              skeleton={<PostListSkeleton />}
              empty={<EmptyState icon="image-filter-hdr" title="No posts yet" message="Share a darshan photo or a moment from the mandir." actionLabel="Create post" onAction={() => router.push('/create-post')} />}
            />
          }
        />
      ) : (
        <FlatList
          data={allImages}
          key="grid"
          numColumns={3}
          keyExtractor={(src, i) => src + i}
          columnWrapperStyle={{ gap: 8 }}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 110 + insets.bottom }}
          refreshControl={refreshControl}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setViewer({ images: allImages, index })} accessibilityLabel={`Photo ${index + 1}`}>
              <Image source={img(item)} style={{ width: tile, height: tile, borderRadius: 12, backgroundColor: colors.creamDeep }} contentFit="cover" transition={150} />
            </Pressable>
          )}
          ListEmptyComponent={
            <RemoteState
              loading={firstLoad}
              error={error}
              onRetry={reload}
              skeleton={<PhotoGridSkeleton size={tile} />}
              empty={<EmptyState icon="image-off-outline" title="No photos yet" message="Photos from community posts will appear here." />}
            />
          }
        />
      )}

      <PressableScale onPress={() => router.push('/create-post')} style={[styles.fab, { bottom: 24 + insets.bottom }]} haptic accessibilityLabel="Create post">
        <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabInner}>
          <Icon name="pencil-plus" size={18} color={colors.white} />
          <Text style={styles.fabText}>Create Post</Text>
        </LinearGradient>
      </PressableScale>

      <CommentsSheet postId={commentsFor} onClose={() => setCommentsFor(null)} />
      <ImageViewer images={viewer?.images ?? []} index={viewer ? viewer.index : null} onClose={() => setViewer(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 18, borderRadius: 28, ...shadow(3, colors.ember) },
  fabInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 52, borderRadius: 28 },
  fabText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
