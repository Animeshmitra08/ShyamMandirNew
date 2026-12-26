import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import type { IconName } from '../components/Icon';
import type { TintName } from '../theme';
import type { NotificationType } from './notifications';

/* ------------------------------------------------------------------ *
 * Which kinds of notification this member wants, kept on the phone.
 * Read by the push listeners (NotificationServices.ts) and the background
 * handler, which can run in its own JS context — so it's a small file read
 * synchronously at start-up rather than React state.
 * ------------------------------------------------------------------ */

export type PrefKey = 'events' | 'eventReminders' | 'announcements' | 'community' | 'newPosts' | 'memberRequests';
export type NotificationPrefs = Record<PrefKey, boolean>;

const DEFAULTS: NotificationPrefs = {
  events: true,
  eventReminders: true,
  announcements: true,
  community: true,
  newPosts: true,
  memberRequests: true,
};

/** Shown on the settings screen, in this order. `adminOnly` rows are hidden from other members. */
export const PREF_ROWS: { key: PrefKey; title: string; sub: string; icon: IconName; tint: TintName; adminOnly?: boolean }[] = [
  { key: 'announcements', title: 'Announcements', sub: 'Temple news from the committee', icon: 'bullhorn', tint: 'orange' },
  { key: 'events', title: 'New events', sub: 'When a new temple event is added', icon: 'calendar-star', tint: 'violet' },
  { key: 'eventReminders', title: 'Event-day reminders', sub: 'A reminder on the day, at the event’s start time', icon: 'bell-ring', tint: 'gold' },
  { key: 'community', title: 'Activity on my posts', sub: 'Likes, comments and replies', icon: 'comment-text', tint: 'green' },
  { key: 'newPosts', title: 'New community posts', sub: 'When a devotee shares a post', icon: 'image-multiple', tint: 'blue' },
  { key: 'memberRequests', title: 'Member requests', sub: 'New signups waiting for approval', icon: 'account-plus', tint: 'teal', adminOnly: true },
];

/** Which setting controls a notification type. `null` = always shown (e.g. test notifications). */
export function prefFor(type: NotificationType): PrefKey | null {
  switch (type) {
    case 'new_event': return 'events';
    case 'event_day': return 'eventReminders';
    case 'announcement': return 'announcements';
    case 'like':
    case 'comment':
    case 'reply':
    case 'comment_like': return 'community';
    case 'new_post': return 'newPosts';
    case 'new_member': return 'memberRequests';
    default: return null;
  }
}

/* ---------- storage ---------- */

const FILE = 'notification-prefs.v1.json';
const file = () => new File(Paths.document, FILE);

function readFile(): NotificationPrefs {
  try {
    const f = file();
    if (!f.exists) return DEFAULTS;
    const raw = JSON.parse(f.textSync());
    const next = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS) as PrefKey[]) if (typeof raw?.[k] === 'boolean') next[k] = raw[k];
    return next;
  } catch {
    return DEFAULTS;
  }
}

let prefs: NotificationPrefs = readFile();
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useNotificationPrefs = () => useSyncExternalStore(subscribe, () => prefs, () => DEFAULTS);

export const getNotificationPrefs = () => prefs;

export function setNotificationPref(key: PrefKey, value: boolean) {
  if (prefs[key] === value) return;
  prefs = { ...prefs, [key]: value };
  listeners.forEach((l) => l());
  try {
    file().write(JSON.stringify(prefs));
  } catch {
    // best-effort — the choice still applies this session
  }
}

/** Is this kind of notification wanted? Pass the push's `data.type`. */
export function isNotificationWanted(type: NotificationType): boolean {
  const key = prefFor(type);
  return key ? prefs[key] : true;
}
