import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { seedPosts } from '../data/seed';
import type { Comment, ImgSrc, JapState, Post } from '../types';
import { dayKey, uid } from '../utils/format';

/**
 * A tiny persisted store for device-local data, built on useSyncExternalStore.
 * Server data (profile, members, events, sevas, transactions) lives in
 * `data/remote.ts`; this store only keeps community posts, RSVPs and the jap counter.
 * Selectors must return existing references (slices of state), not new objects.
 */
export type State = {
  version: 1;
  posts: Post[];
  rsvps: string[];
  jap: JapState;
};

/** Who is acting — the logged-in member, passed in by the screens. */
export type Author = { id: string; name: string; role: string };

// SecureStore keys may only contain alphanumerics, ".", "-" and "_"
const KEY = 'shyam-mandir.state.v1';

function initialState(): State {
  return {
    version: 1,
    posts: seedPosts(),
    rsvps: [],
    jap: { total: 0, today: 0, day: dayKey(), current: 0 },
  };
}

let state: State = initialState();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function set(updater: (s: State) => State) {
  state = updater(state);
  listeners.forEach((l) => l());
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    SecureStore.setItemAsync(KEY, JSON.stringify(state)).catch(() => {});
  }, 250);
}

export const getState = () => state;

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

export async function hydrate() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<State>;
      if (saved.version === 1) {
        const base = initialState();
        // Pick known keys only — older saves also carried profile/transactions.
        state = {
          version: 1,
          posts: saved.posts ?? base.posts,
          rsvps: saved.rsvps ?? base.rsvps,
          jap: saved.jap ?? base.jap,
        };
      }
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
}

/* ---------- helpers ---------- */
function mapComments(list: Comment[], id: string, fn: (c: Comment) => Comment): Comment[] {
  return list.map((c) => (c.id === id ? fn(c) : { ...c, replies: mapComments(c.replies, id, fn) }));
}
const updatePost = (id: string, fn: (p: Post) => Post) =>
  set((s) => ({ ...s, posts: s.posts.map((p) => (p.id === id ? fn(p) : p)) }));

export function countComments(list: Comment[]): number {
  return list.reduce((n, c) => n + 1 + countComments(c.replies), 0);
}

/* ---------- community ---------- */
export function toggleLike(postId: string) {
  updatePost(postId, (p) => ({ ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) }));
}

export function likePost(postId: string) {
  updatePost(postId, (p) => (p.likedByMe ? p : { ...p, likedByMe: true, likes: p.likes + 1 }));
}

export function toggleCommentLike(postId: string, commentId: string) {
  updatePost(postId, (p) => ({
    ...p,
    comments: mapComments(p.comments, commentId, (c) => ({ ...c, likedByMe: !c.likedByMe, likes: c.likes + (c.likedByMe ? -1 : 1) })),
  }));
}

export function addComment(author: Author, postId: string, text: string, parentId?: string) {
  const comment: Comment = { id: uid('c'), author: author.name, text: text.trim(), createdAt: Date.now(), likes: 0, likedByMe: false, replies: [] };
  updatePost(postId, (p) => ({
    ...p,
    comments: parentId
      ? mapComments(p.comments, parentId, (c) => ({ ...c, replies: [...c.replies, comment] }))
      : [...p.comments, comment],
  }));
}

export function addPost(author: Author, caption: string, images: ImgSrc[]) {
  const post: Post = {
    id: uid('p'), authorId: author.id, authorName: author.name, authorRole: author.role.toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER',
    createdAt: Date.now(), caption: caption.trim(), images, likes: 0, likedByMe: false, comments: [],
  };
  set((s) => ({ ...s, posts: [post, ...s.posts] }));
  return post;
}

export function deletePost(id: string) {
  set((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== id) }));
}

/* ---------- events ---------- */
export function toggleRsvp(eventId: string) {
  set((s) => ({ ...s, rsvps: s.rsvps.includes(eventId) ? s.rsvps.filter((r) => r !== eventId) : [...s.rsvps, eventId] }));
}

/* ---------- naam jap ---------- */
export const MALA = 108;

export function japTap() {
  let completedMala = false;
  set((s) => {
    const today = s.jap.day === dayKey() ? s.jap.today : 0;
    const current = s.jap.current + 1 >= MALA ? 0 : s.jap.current + 1;
    completedMala = current === 0;
    return { ...s, jap: { total: s.jap.total + 1, today: today + 1, day: dayKey(), current } };
  });
  return completedMala;
}

export function japResetMala() {
  set((s) => ({ ...s, jap: { ...s.jap, current: 0 } }));
}
