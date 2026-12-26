import { File, Paths } from 'expo-file-system';
import type { Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import type { IconName } from '../components/Icon';
import type { TintName } from '../theme';

/* ------------------------------------------------------------------ *
 * Notification inbox: every push / reminder this phone receives, kept
 * on the device (the API has no notifications table). Saved to a JSON
 * file rather than SecureStore, which is too small for a list.
 *
 * Written from the push listeners in Services/NotificationServices.ts and
 * from the background handler (Services/notificationBackground.ts), which
 * can run in a separate JS context while the app is closed — so the file
 * is re-read whenever the app comes back to the foreground.
 * ------------------------------------------------------------------ */

export type NotificationType =
  | 'new_event' | 'event_day' | 'new_member' | 'announcement'
  | 'new_post' | 'like' | 'comment' | 'reply' | 'comment_like'
  | 'other';

export type InboxItem = {
  /** FCM messageId / notifee id — used to avoid listing the same push twice. */
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** The push's data payload (eventId, postId…), used to open the right screen. */
  data: Record<string, string>;
  receivedAt: number;
  read: boolean;
};

/** Oldest entries beyond this are dropped. */
const MAX_ITEMS = 100;
const FILE = 'notifications-inbox.v1.json';

const KNOWN: NotificationType[] = ['new_event', 'event_day', 'new_member', 'announcement', 'new_post', 'like', 'comment', 'reply', 'comment_like'];
export const typeOf = (data?: Record<string, unknown>): NotificationType => {
  const t = String(data?.type ?? '');
  return (KNOWN as string[]).includes(t) ? (t as NotificationType) : 'other';
};

/* ---------- storage ---------- */

const file = () => new File(Paths.document, FILE);

function readFile(): InboxItem[] {
  try {
    const f = file();
    if (!f.exists) return [];
    const raw = JSON.parse(f.textSync());
    return Array.isArray(raw) ? raw.filter((n) => n && typeof n.id === 'string' && typeof n.receivedAt === 'number') : [];
  } catch {
    return []; // corrupt file — start an empty inbox
  }
}

let items: InboxItem[] = readFile();
const listeners = new Set<() => void>();

function commit(next: InboxItem[]) {
  items = next.sort((a, b) => b.receivedAt - a.receivedAt).slice(0, MAX_ITEMS);
  listeners.forEach((l) => l());
  try {
    file().write(JSON.stringify(items));
  } catch {
    // best-effort — the in-memory inbox still works this session
  }
}

/* ---------- reads ---------- */

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useNotifications = () => useSyncExternalStore(subscribe, () => items, () => items);

export const useUnreadCount = () =>
  useSyncExternalStore(subscribe, () => items.reduce((n, i) => n + (i.read ? 0 : 1), 0), () => 0);

/** Pick up items the background handler wrote while the app was closed. */
export function reloadNotificationsFromDisk() {
  const disk = readFile();
  // Merge so nothing received in this session is lost; keep "read" if either copy says so.
  const byId = new Map(disk.map((i) => [i.id, i]));
  for (const i of items) {
    const d = byId.get(i.id);
    byId.set(i.id, d ? { ...d, read: d.read || i.read } : i);
  }
  commit([...byId.values()]);
}

/* ---------- writes ---------- */

export function addNotification(n: { id?: string; title?: string; body?: string; data?: Record<string, unknown>; receivedAt?: number; read?: boolean }) {
  const title = (n.title ?? '').trim();
  const body = (n.body ?? '').trim();
  if (!title && !body) return; // silent/data-only pushes aren't worth listing
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(n.data ?? {})) if (v != null) data[k] = String(v);
  const id = n.id || `${typeOf(data)}-${n.receivedAt ?? Date.now()}-${title}`;

  const existing = items.find((i) => i.id === id);
  if (existing) {
    // Seen before (e.g. background handler, then tapped): only update the read state.
    if (n.read && !existing.read) markRead(id);
    return;
  }
  commit([{ id, type: typeOf(data), title, body, data, receivedAt: n.receivedAt ?? Date.now(), read: !!n.read }, ...items]);
}

export const markRead = (id?: string) => {
  if (id && items.some((i) => i.id === id && !i.read)) commit(items.map((i) => (i.id === id ? { ...i, read: true } : i)));
};

export const markAllRead = () => {
  if (items.some((i) => !i.read)) commit(items.map((i) => (i.read ? i : { ...i, read: true })));
};

export const removeNotification = (id: string) => commit(items.filter((i) => i.id !== id));

/** Empty the inbox — also called on logout so the next member starts clean. */
export const clearNotifications = () => commit([]);

/* ---------- display & routing ---------- */

export const NOTIFICATION_LOOK: Record<NotificationType, { icon: IconName; tint: TintName; label: string }> = {
  new_event: { icon: 'calendar-star', tint: 'violet', label: 'Event' },
  event_day: { icon: 'bell-ring', tint: 'orange', label: 'Reminder' },
  new_member: { icon: 'account-plus', tint: 'teal', label: 'Member' },
  announcement: { icon: 'bullhorn', tint: 'orange', label: 'Announcement' },
  new_post: { icon: 'image-multiple', tint: 'blue', label: 'Post' },
  like: { icon: 'heart', tint: 'rose', label: 'Like' },
  comment: { icon: 'comment-text', tint: 'green', label: 'Comment' },
  reply: { icon: 'reply', tint: 'green', label: 'Reply' },
  comment_like: { icon: 'heart', tint: 'rose', label: 'Like' },
  other: { icon: 'bell', tint: 'brown', label: 'Notice' },
};

/** Screen a notification opens — shared by inbox taps and taps on the system notification. */
export function notificationRoute(data?: Record<string, unknown>): Href | null {
  const type = typeOf(data);
  const eventId = data?.eventId ? String(data.eventId) : '';
  switch (type) {
    case 'new_event':
    case 'event_day':
      return eventId ? { pathname: '/event/[id]', params: { id: eventId } } : '/events';
    case 'new_member':
      // Pending members aren't on the Committee list; the request is reviewed here.
      return '/member-requests';
    case 'announcement':
      return '/announcements';
    case 'new_post':
    case 'like':
    case 'comment':
    case 'reply':
    case 'comment_like':
      return { pathname: '/community', params: { tab: 'feed' } };
    default:
      return null;
  }
}
