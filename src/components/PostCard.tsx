import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { img } from '../data/images';
import { useProfile } from '../context/AuthContext';
import { countComments, likePost, toggleLike, type Author } from '../data/posts';
import { colors, radius, shadow } from '../theme';
import { apiErrorMessage } from '../utils/apiFormat';
import { toast } from './Toast';
import type { Post } from '../types';
import { shortDate, timeAgo } from '../utils/format';
import { Icon } from './Icon';
import { Avatar } from './ui';

export async function sharePost(p: Post) {
  try {
    await Share.share({ message: `${p.caption}\n\n— ${p.authorName}, shared from the Shyam Mandir app 🙏` });
  } catch {
    // user dismissed
  }
}

type Props = {
  post: Post;
  onComments: () => void;
  onOpenImage: (index: number) => void;
  onMore?: () => void;
};

export function PostCard({ post, onComments, onOpenImage, onMore }: Props) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const burst = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const commentCount = countComments(post.comments);
  const profile = useProfile();
  const me: Author | null = profile ? { id: profile.id, name: profile.name, role: profile.role } : null;
  const fail = (e: unknown) => toast(apiErrorMessage(e, 'Couldn’t save your like. Check your connection.'), 'alert-circle-outline');

  const popHeart = () => {
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, bounciness: 18, speed: 14 }).start();
  };

  const onImagePress = (index: number) => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = 0;
      if (me) likePost(me, post.id).catch(fail);
      popHeart();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      burst.setValue(0);
      Animated.sequence([
        Animated.spring(burst, { toValue: 1, useNativeDriver: true, bounciness: 14, speed: 18 }),
        Animated.timing(burst, { toValue: 0, duration: 260, delay: 250, useNativeDriver: true }),
      ]).start();
    } else {
      lastTap.current = now;
      tapTimer.current = setTimeout(() => onOpenImage(index), 280);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar name={post.authorName} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={styles.author}>{post.authorName}</Text>
          <Text style={styles.meta}>{post.authorRole} · {shortDate(new Date(post.createdAt))}</Text>
        </View>
        {onMore ? (
          <Pressable onPress={onMore} hitSlop={10} accessibilityLabel="Post options">
            <Icon name="dots-vertical" size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {post.images.length > 0 ? (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              scrollEnabled={post.images.length > 1}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {post.images.map((src, i) => (
                <Pressable key={src + i} onPress={() => onImagePress(i)} accessibilityLabel="Open photo. Double tap to like">
                  <Image source={img(src)} style={{ width, aspectRatio: 1.45, backgroundColor: colors.creamDeep }} contentFit="cover" transition={200} />
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={{ aspectRatio: 1.45 }} />
          )}
          <Animated.View pointerEvents="none" style={[styles.burst, { opacity: burst, transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.15] }) }] }]}>
            <Icon name="heart" size={96} color="rgba(255,255,255,0.95)" />
          </Animated.View>
          {post.images.length > 1 ? (
            <View style={styles.dots}>
              {post.images.map((_, i) => <View key={i} style={[styles.dot, i === page && styles.dotOn]} />)}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={styles.action}
          onPress={() => {
            if (me) toggleLike(me, post.id).catch(fail);
            popHeart();
            Haptics.selectionAsync().catch(() => {});
          }}
          accessibilityLabel={post.likedByMe ? 'Unlike' : 'Like'}
        >
          <Animated.View style={{ transform: [{ scale: pop }] }}>
            <Icon name={post.likedByMe ? 'heart' : 'heart-outline'} size={22} color={post.likedByMe ? colors.red : colors.inkSoft} />
          </Animated.View>
          <Text style={[styles.actionText, post.likedByMe && { color: colors.red }]}>{post.likes > 0 ? post.likes : 'Like'}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={onComments} accessibilityLabel="Comments">
          <Icon name="comment-outline" size={21} color={colors.inkSoft} />
          <Text style={styles.actionText}>{commentCount > 0 ? commentCount : 'Comment'}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => sharePost(post)} accessibilityLabel="Share">
          <Icon name="share-variant-outline" size={20} color={colors.inkSoft} />
          <Text style={styles.actionText}>Share</Text>
        </Pressable>
      </View>

      {post.caption ? (
        <Text style={styles.caption}>
          <Text style={{ fontWeight: '700' }}>{post.authorName} </Text>
          {post.caption}
        </Text>
      ) : null}
      {commentCount > 0 ? (
        <Pressable onPress={onComments} hitSlop={6}>
          <Text style={styles.viewAll}>View all {commentCount} comments</Text>
        </Pressable>
      ) : null}
      <Text style={styles.ago}>{timeAgo(post.createdAt)}</Text>
    </View>
  );
}

/** Compact card for the home screen. */
export function HighlightCard({ post, onPress }: { post: Post; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.hl} accessibilityRole="button">
      {post.images[0] ? <Image source={img(post.images[0])} style={{ width: '100%', aspectRatio: 1.75 }} contentFit="cover" transition={200} /> : null}
      <Text style={styles.hlCaption} numberOfLines={2}>{post.caption}</Text>
      <View style={styles.hlFoot}>
        <Avatar name={post.authorName} size={34} />
        <View style={{ flex: 1 }}>
          <Text style={styles.author}>{post.authorName}</Text>
          <Text style={styles.meta}>{post.authorRole} · {shortDate(new Date(post.createdAt))}</Text>
        </View>
        <Icon name={post.likedByMe ? 'heart' : 'heart-outline'} size={16} color={post.likedByMe ? colors.red : colors.inkSoft} />
        <Text style={styles.small}>{post.likes}</Text>
        <Icon name="comment-outline" size={15} color={colors.inkSoft} style={{ marginLeft: 6 }} />
        <Text style={styles.small}>{countComments(post.comments)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', paddingBottom: 12, ...shadow(1) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  author: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 11, color: colors.muted, marginTop: 1 },
  burst: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotOn: { backgroundColor: colors.white, width: 16 },
  actions: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, marginHorizontal: 12 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10 },
  actionText: { fontSize: 13.5, color: colors.inkSoft },
  caption: { fontSize: 14, color: colors.ink, paddingHorizontal: 14, marginTop: 10, lineHeight: 20 },
  viewAll: { fontSize: 13, color: colors.muted, paddingHorizontal: 14, marginTop: 6 },
  ago: { fontSize: 11, color: colors.faint, paddingHorizontal: 14, marginTop: 6 },
  hl: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow(1) },
  hlCaption: { fontSize: 14, color: colors.ink, padding: 14, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, marginHorizontal: 0 },
  hlFoot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 12 },
  small: { fontSize: 12, color: colors.inkSoft },
});
