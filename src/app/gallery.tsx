import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImageViewer } from '../components/ImageViewer';
import { ScreenHeader } from '../components/ScreenHeader';
import { Chip, ChipRow, EmptyState, HeaderBadge } from '../components/ui';
import { img } from '../data/images';
import { useSevas } from '../data/remote';
import { useProfile } from '../context/AuthContext';
import { usePosts } from '../data/posts';
import { colors } from '../theme';

type Filter = 'all' | 'darshan' | 'seva' | 'community';
type Photo = { src: string; kind: Exclude<Filter, 'all'>; caption: string };

export default function Gallery() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { posts } = usePosts(useProfile()?.id);
  const { data: sevas } = useSevas();
  const [filter, setFilter] = useState<Filter>('all');
  const [index, setIndex] = useState<number | null>(null);

  const photos = useMemo<Photo[]>(() => {
    const darshan: Photo[] = [
      { src: 'asset:deity', kind: 'darshan', caption: 'Shringar darshan' },
      { src: 'asset:hero', kind: 'darshan', caption: 'Mandir mandap' },
    ];
    const seva: Photo[] = (sevas ?? []).filter((s) => s.image).map((s) => ({ src: s.image as string, kind: 'seva', caption: s.name }));
    const community: Photo[] = posts.flatMap((p) => p.images.map((src) => ({ src, kind: 'community' as const, caption: p.caption })));
    return [...darshan, ...seva, ...community];
  }, [posts, sevas]);

  const shown = filter === 'all' ? photos : photos.filter((p) => p.kind === filter);
  const tile = (width - 16 * 2 - 10) / 2;

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Gallery" subtitle="Temple photos" leading="back" right={<HeaderBadge icon="image-multiple" value={photos.length} />} />
      <View style={{ paddingTop: 14 }}>
        <ChipRow>
          {(['all', 'darshan', 'seva', 'community'] as Filter[]).map((f) => (
            <Chip key={f} label={f === 'all' ? 'All photos' : f[0].toUpperCase() + f.slice(1)} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
        </ChipRow>
      </View>
      <FlatList
        data={shown}
        key={filter}
        numColumns={2}
        keyExtractor={(p, i) => p.src + i}
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 + insets.bottom }}
        renderItem={({ item, index: i }) => (
          <Pressable onPress={() => setIndex(i)} style={{ width: tile }} accessibilityLabel={item.caption}>
            <Image source={img(item.src)} style={[styles.img, { height: i % 3 === 0 ? tile * 1.25 : tile }]} contentFit="cover" transition={150} />
            <Text style={styles.caption} numberOfLines={1}>{item.caption}</Text>
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState icon="image-off-outline" title="No photos here yet" message="Try another category." />}
      />
      <ImageViewer images={shown.map((p) => p.src)} index={index} onClose={() => setIndex(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  img: { width: '100%', borderRadius: 14, backgroundColor: colors.creamDeep },
  caption: { fontSize: 12, color: colors.inkSoft, marginTop: 6, marginLeft: 2 },
});
