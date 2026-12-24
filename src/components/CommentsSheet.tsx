import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfile } from '../context/AuthContext';
import { addComment, countComments, toggleCommentLike, usePosts, type Author } from '../data/posts';
import { colors } from '../theme';
import type { Comment } from '../types';
import { apiErrorMessage } from '../utils/apiFormat';
import { timeAgo } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { toast } from './Toast';
import { Avatar, EmptyState } from './ui';

export function CommentsSheet({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const [id, setId] = useState<string | null>(postId);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  // Opening a different post starts a fresh draft. Keep the last post while the sheet slides closed.
  if (postId && postId !== id) {
    setId(postId);
    setText('');
    setReplyTo(null);
  }
  const me = useProfile();
  const { posts } = usePosts(me?.id);
  const post = posts.find((p) => p.id === id);
  const author: Author | null = me ? { id: me.id, name: me.name, role: me.role } : null;
  const myName = me?.name ?? 'Devotee';
  const fail = (msg: string) => (e: unknown) => toast(apiErrorMessage(e, msg), 'alert-circle-outline');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const count = post ? countComments(post.comments) : 0;
  const send = () => {
    if (!post || !author || !text.trim()) return;
    const draft = text;
    const draftReply = replyTo;
    // Shown at once; if the save fails the comment disappears and the text comes back to retry.
    addComment(author, post.id, draft, draftReply?.id).catch((e) => {
      setText(draft);
      setReplyTo(draftReply);
      fail('Couldn’t post your comment. Check your connection and try again.')(e);
    });
    setText('');
    setReplyTo(null);
  };

  const renderComment = (c: Comment, depth = 0) => (
    <View key={c.id} style={{ marginLeft: depth ? 42 : 0, marginTop: depth ? 8 : 14 }}>
      <View style={styles.row}>
        <Avatar name={c.author} size={depth ? 28 : 34} />
        <View style={{ flex: 1 }}>
          <View style={[styles.bubble, depth > 0 && { backgroundColor: '#F6F1EC' }]}>
            <View style={styles.bubbleHead}>
              <Text style={styles.name}>{c.author}</Text>
              <Text style={styles.time}>{timeAgo(c.createdAt)}</Text>
            </View>
            <Text style={styles.text}>{c.text}</Text>
          </View>
          <View style={styles.tools}>
            <Pressable onPress={() => post && author && toggleCommentLike(author, post.id, c.id).catch(fail('Couldn’t save your like. Check your connection.'))} style={styles.tool} hitSlop={8} accessibilityLabel="Like comment">
              <Icon name={c.likedByMe ? 'heart' : 'heart-outline'} size={14} color={c.likedByMe ? colors.red : colors.muted} />
              {c.likes > 0 ? <Text style={styles.toolText}>{c.likes}</Text> : null}
            </Pressable>
            {depth === 0 ? (
              <Pressable
                onPress={() => {
                  setReplyTo({ id: c.id, name: c.author });
                  inputRef.current?.focus();
                }}
                style={styles.tool}
                hitSlop={8}
              >
                <Icon name="reply" size={14} color={colors.muted} />
                <Text style={styles.toolText}>Reply</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
      {c.replies.map((r) => renderComment(r, depth + 1))}
    </View>
  );

  return (
    <BottomSheet visible={!!postId} onClose={onClose}>
      <Text style={styles.title}>Comments{count ? ` (${count})` : ''}</Text>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        {post && post.comments.length ? post.comments.map((c) => renderComment(c)) : (
          <EmptyState icon="comment-text-outline" title="No comments yet" message="Be the first to share your thoughts 🙏" style={{ paddingVertical: 40 }} />
        )}
      </ScrollView>
      {replyTo ? (
        <View style={styles.replyBar}>
          <Text style={styles.replyText}>Replying to {replyTo.name}</Text>
          <Pressable onPress={() => setReplyTo(null)} hitSlop={10} accessibilityLabel="Cancel reply">
            <Icon name="close" size={16} color={colors.muted} />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.inputRow}>
        <Avatar name={myName} uri={me?.avatar} size={34} />
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={setText}
          placeholder={replyTo ? `Reply to ${replyTo.name}…` : 'Write a comment…'}
          placeholderTextColor={colors.faint}
          style={styles.input}
          multiline
          maxLength={500}
        />
        <Pressable onPress={send} disabled={!text.trim()} style={[styles.send, !text.trim() && { opacity: 0.4 }]} accessibilityLabel="Send comment">
          <Icon name="send" size={18} color={colors.white} />
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: 'center', fontSize: 16, fontWeight: '600', color: colors.ink, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: 'row', gap: 10 },
  bubble: { backgroundColor: colors.cream, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  bubbleHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 13, fontWeight: '700', color: colors.ink },
  time: { fontSize: 11, color: colors.muted },
  text: { fontSize: 14, color: colors.ink, marginTop: 2, lineHeight: 19 },
  tools: { flexDirection: 'row', gap: 16, marginTop: 5, marginLeft: 6 },
  tool: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  toolText: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  replyBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.cream, paddingHorizontal: 16, paddingVertical: 8 },
  replyText: { fontSize: 12.5, color: colors.brownInk, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  input: { flex: 1, minHeight: 42, maxHeight: 110, borderWidth: 1, borderColor: '#E8DCD0', borderRadius: 21, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontSize: 14, color: colors.ink },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.saffron, alignItems: 'center', justifyContent: 'center' },
});
