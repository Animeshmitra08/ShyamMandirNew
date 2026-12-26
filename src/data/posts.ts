import { useMemo } from 'react';
import { fileUploadApi, galleryApi } from '../Services/Api';
import type { Comment, Post } from '../types';
import type { GalleryItem } from '../types/GalleryTypes';
import { uid } from '../utils/format';
import { galleryResource } from './remote';

/* ------------------------------------------------------------------ *
 * Community posts, stored as GalleryMaster rows.
 *
 *   description → caption          photo     → first image (API filename)
 *   createdBy   → author's name    createdOn → post time
 *   status      → 1 when deleted (soft delete, like every other list)
 *   galleryJson → everything the table has no column for (PostJson below)
 *
 * Rows added outside the app (e.g. temple photos from an admin panel) have no
 * PostJson; they still show, using their header, description and photo.
 * ------------------------------------------------------------------ */

type StoredComment = {
  id: string;
  authorId: string;
  author: string;
  text: string;
  createdAt: number;
  likedBy: string[];
  replies: StoredComment[];
};

type PostJson = {
  kind: 'post';
  authorId: string;
  authorName: string;
  authorRole: 'ADMIN' | 'USER';
  images: string[];
  /** Member ids, so "liked by me" is right for each user and likes can't be double-counted. */
  likedBy: string[];
  /** Total likes, saved alongside `likedBy` so the count can be read without parsing the list. */
  likes: number;
  comments: StoredComment[];
};

/** Who is acting — the signed-in member. */
export type Author = { id: string; name: string; role: string };

/* ---------- parsing ---------- */

function parseJson(raw: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []);

function storedComments(v: unknown): StoredComment[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((c) => c && typeof c === 'object' && typeof c.id === 'string')
    .map((c) => ({
      id: c.id,
      authorId: String(c.authorId ?? ''),
      author: String(c.author ?? 'Devotee'),
      text: String(c.text ?? ''),
      createdAt: Number(c.createdAt) || 0,
      likedBy: strings(c.likedBy),
      replies: storedComments(c.replies),
    }));
}

/** The photo column is documented as "URL or base64"; bare base64 needs a data: prefix to display. */
function photoSrc(photo: string): string {
  const p = photo.trim();
  if (!p) return '';
  if (/^[A-Za-z0-9+/=\s]{200,}$/.test(p)) return `data:image/jpeg;base64,${p.replace(/\s/g, '')}`;
  return p;
}

/** Read a row's post data, filling gaps for rows that weren't created by the app. */
function readPost(g: GalleryItem): PostJson {
  const j = parseJson(g.galleryJson);
  const images = strings(j.images);
  const photo = photoSrc(g.photo);
  const likedBy = strings(j.likedBy);
  return {
    kind: 'post',
    authorId: String(j.authorId ?? ''),
    authorName: String(j.authorName ?? '') || g.createdBy || 'Shyam Mandir',
    authorRole: j.authorRole === 'ADMIN' ? 'ADMIN' : 'USER',
    images: images.length ? images : photo ? [photo] : [],
    likedBy,
    // `likedBy` is the source of truth; a saved count alone (e.g. a row written elsewhere) is used only when there's no list.
    likes: likedBy.length || Math.max(0, Number(j.likes) || 0),
    comments: storedComments(j.comments),
  };
}

function toComment(c: StoredComment, me: string): Comment {
  return {
    id: c.id,
    author: c.author,
    text: c.text,
    createdAt: c.createdAt,
    likes: c.likedBy.length,
    likedByMe: !!me && c.likedBy.includes(me),
    replies: c.replies.map((r) => toComment(r, me)),
  };
}

function toPost(g: GalleryItem, me: string): Post | null {
  if (!g.id) return null;
  // Announcements share the GalleryMaster table (see data/announcements.ts) but aren't feed posts.
  if (parseJson(g.galleryJson).kind === 'announcement') return null;
  const j = readPost(g);
  return {
    id: g.id,
    authorId: j.authorId,
    authorName: j.authorName,
    authorRole: j.authorRole,
    createdAt: new Date(g.createdOn).getTime() || 0,
    caption: g.description || g.headerName || '',
    images: j.images,
    likes: j.likes,
    likedByMe: !!me && j.likedBy.includes(me),
    comments: j.comments.map((c) => toComment(c, me)),
  };
}

/* ---------- hooks ---------- */

/** Feed posts for the signed-in member (`meId` decides "liked by me"), newest first. */
export function usePosts(meId: string | undefined) {
  const res = galleryResource.use();
  const posts = useMemo(
    () => (res.data ?? []).map((g) => toPost(g, meId ?? '')).filter((p): p is Post => !!p),
    [res.data, meId],
  );
  return { ...res, posts };
}

export function countComments(list: Comment[]): number {
  return list.reduce((n, c) => n + 1 + countComments(c.replies), 0);
}

/* ---------- writes ---------- */

const now = () => new Date().toISOString();

/**
 * Update one row: apply the change on screen at once, send the whole row to the API,
 * and put the old row back if the save fails. Throws the API error to the caller.
 */
async function updateRow(id: string, by: Author, change: (g: GalleryItem) => GalleryItem) {
  const before = galleryResource.get()?.find((g) => g.id === id);
  if (!before) throw new Error('This post is no longer available. Pull down to refresh.');
  const after = { ...change(before), updatedBy: by.name, updatedOn: now() };
  const swap = (row: GalleryItem) => galleryResource.mutate((rows = []) => rows.map((g) => (g.id === id ? row : g)));
  swap(after);
  try {
    await galleryApi.post(after);
  } catch (e) {
    swap(before);
    throw e;
  }
}

/** Rewrite a row's post data. Unknown keys already in galleryJson are kept. */
function withPost(g: GalleryItem, fn: (p: PostJson) => PostJson): GalleryItem {
  const next = fn(readPost(g));
  return { ...g, galleryJson: JSON.stringify({ ...parseJson(g.galleryJson), ...next }) };
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function mapComments(list: StoredComment[], id: string, fn: (c: StoredComment) => StoredComment): StoredComment[] {
  return list.map((c) => (c.id === id ? fn(c) : { ...c, replies: mapComments(c.replies, id, fn) }));
}

/** Upload any local photos, then insert a new gallery row. */
export async function createPost(author: Author, caption: string, localImages: string[]) {
  const images: string[] = [];
  for (const uri of localImages) images.push((await fileUploadApi.post(uri)).fileName);

  const text = caption.trim();
  const json: PostJson = {
    kind: 'post',
    authorId: author.id,
    authorName: author.name,
    authorRole: author.role.trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER',
    images,
    likedBy: [],
    likes: 0,
    comments: [],
  };
  const stamp = now();
  await galleryApi.post({
    headerName: text.split('\n')[0].slice(0, 60) || 'Community post',
    description: text,
    photo: images[0] ?? '',
    galleryJson: JSON.stringify(json),
    createdBy: author.name,
    createdOn: stamp,
    updatedBy: author.name,
    updatedOn: stamp,
    status: 0,
  });
  // The API doesn't return the new row's Id reliably, so fetch the list to get it.
  await galleryResource.load(true);
}

export const deletePost = (by: Author, postId: string) =>
  updateRow(postId, by, (g) => ({ ...g, status: 1 })).then(() =>
    galleryResource.mutate((rows = []) => rows.filter((g) => g.id !== postId)),
  );

export const toggleLike = (by: Author, postId: string) =>
  updateRow(postId, by, (g) =>
    withPost(g, (p) => {
      const liked = p.likedBy.includes(by.id);
      const likedBy = toggle(p.likedBy, by.id);
      // Keep the saved count in step with the list; if only a count existed before, adjust it by one.
      const likes = p.likedBy.length ? likedBy.length : Math.max(likedBy.length, p.likes + (liked ? -1 : 1));
      return { ...p, likedBy, likes };
    }),
  );

/** Double-tap: like only, never unlike. */
export function likePost(by: Author, postId: string) {
  const row = galleryResource.get()?.find((g) => g.id === postId);
  if (!row || readPost(row).likedBy.includes(by.id)) return Promise.resolve();
  return toggleLike(by, postId);
}

export const toggleCommentLike = (by: Author, postId: string, commentId: string) =>
  updateRow(postId, by, (g) =>
    withPost(g, (p) => ({ ...p, comments: mapComments(p.comments, commentId, (c) => ({ ...c, likedBy: toggle(c.likedBy, by.id) })) })),
  );

export function addComment(by: Author, postId: string, text: string, parentId?: string) {
  const comment: StoredComment = { id: uid('c'), authorId: by.id, author: by.name, text: text.trim(), createdAt: Date.now(), likedBy: [], replies: [] };
  return updateRow(postId, by, (g) =>
    withPost(g, (p) => ({
      ...p,
      comments: parentId ? mapComments(p.comments, parentId, (c) => ({ ...c, replies: [...c.replies, comment] })) : [...p.comments, comment],
    })),
  );
}
