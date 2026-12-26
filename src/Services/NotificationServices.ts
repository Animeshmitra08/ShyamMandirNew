import {
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import notifee, {
  AndroidImportance,
  AndroidStyle,
  EventType,
  TimestampTrigger,
  TriggerType,
} from 'react-native-notify-kit';
import * as SecureStore from 'expo-secure-store';
import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system/legacy';
import type { Href } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { isNotificationWanted } from '../data/notificationPrefs';
import { addNotification, markRead, notificationRoute, typeOf } from '../data/notifications';
import { getFirebaseToken, getImageUrl, MemberMaster, postNotification, postTokenToDatabase } from './Api';
import { getAuthToken } from './AuthToken';
import { Member } from '../types/Login';
import { Event as TempleEvent } from '../types/EventTypes';
import { FirebaseTokenTypes } from '../types/FirebaseTokenTypes';

const CHANNEL_ID = 'pickup_sound_v1_2026';
const TOKEN_KEY = 'fcm_token_secure';

let currentUser: Member | null = null;
let initialized = false;
// const deviceId = Application.getAndroidId() ?? 'unknown';

export const setCurrentUserForNotifications = (user: Member | null) => {
  currentUser = user;
};

// Token table cache, pushed in by DataContext whenever it (re)loads the
// FirebaseToken table — same pattern as currentUser above, since this module
// can't read React context. Senders use it instead of re-fetching every time.
let cachedFirebaseTokens: FirebaseTokenTypes[] = [];

export const setFirebaseTokensForNotifications = (
  tokens: FirebaseTokenTypes[],
) => {
  cachedFirebaseTokens = tokens ?? [];
};

// Cache-first; falls back to a fresh fetch (and refills the cache) when
// DataContext hasn't loaded the table yet
const getNotificationTokens = async (): Promise<FirebaseTokenTypes[]> => {
  if (cachedFirebaseTokens.length > 0) return cachedFirebaseTokens;
  const fetched = await getFirebaseToken();
  cachedFirebaseTokens = fetched ?? [];
  return cachedFirebaseTokens;
};

// ─── Notification tap → screen navigation ────────────────────────────────────
// The root layout registers expo-router's push here once the navigator is
// mounted. Taps that arrive before that (cold start from a quit-state
// notification) are queued and flushed on registration.

type NotificationNavigator = (href: Href) => void;

let notificationNavigator: NotificationNavigator | null = null;
let pendingNotificationNav: Href | null = null;

export const setNotificationNavigator = (nav: NotificationNavigator) => {
  notificationNavigator = nav;
  if (pendingNotificationNav) {
    const href = pendingNotificationNav;
    pendingNotificationNav = null;
    nav(href);
  }
};

export const clearNotificationNavigator = () => {
  notificationNavigator = null;
};

// ─── Notification images ─────────────────────────────────────────────────────
// GetImage requires the Bearer token, but Android renders notification images
// natively with a plain URL fetch (no headers). So the image is downloaded to
// the cache with auth here, and notifee gets the local file uri instead.

const toLocalNotificationImage = async (
  filename?: string,
): Promise<string | undefined> => {
  if (!filename) return undefined;
  const url = getImageUrl(filename);
  if (!url) return undefined;
  if (!/^https?:/i.test(url)) return url; // already a local/data uri

  try {
    const safeName = filename.replace(/[^\w.-]/g, '_');
    const dest = `${FileSystem.cacheDirectory}notif_${safeName}`;
    const info = await FileSystem.getInfoAsync(dest);
    if (info.exists) return dest;

    const token = getAuthToken();
    const result = await FileSystem.downloadAsync(
      url,
      dest,
      token ? { headers: { Authorization: `Bearer ${token}` } } : {},
    );
    return result.status === 200 ? result.uri : undefined;
  } catch {
    return undefined; // image is decoration — the notification still shows
  }
};

// Route a notification's data payload to the screen it belongs to
// (same mapping the inbox uses — see data/notifications.ts)
const handleNotificationNavigation = (data?: Record<string, any>) => {
  const target = notificationRoute(data);
  if (!target) return;

  if (notificationNavigator) {
    notificationNavigator(target);
  } else {
    pendingNotificationNav = target;
  }
};

// ─── Inbox capture ───────────────────────────────────────────────────────────
// Every way a notification reaches this phone also records it in the inbox.
// Ids are the FCM messageId (or notifee id), so a push saved by the background
// handler and later tapped is listed once and just marked read.

type RemoteLike = {
  messageId?: string;
  sentTime?: number;
  notification?: { title?: string; body?: string };
  data?: Record<string, unknown>;
};

/** Muted in Notification settings? Tapped notifications are still listed — the member chose to open them. */
const isMuted = (data?: Record<string, unknown>) => !isNotificationWanted(typeOf(data));

export const saveRemoteMessage = (m: RemoteLike, read = false) =>
  (read || !isMuted(m.data)) &&
  addNotification({
    id: m.messageId,
    title: m.notification?.title ?? String(m.data?.title ?? ''),
    body: m.notification?.body ?? String(m.data?.body ?? ''),
    data: m.data,
    receivedAt: m.sentTime || Date.now(),
    read,
  });

type NotifeeLike = { id?: string; title?: string; body?: string; data?: Record<string, unknown> };

/** A notifee notification was shown (local event reminders) or tapped. */
const saveNotifeeNotification = (n: NotifeeLike | undefined, read: boolean) => {
  if (!n) return;
  // Foreground pushes are saved on arrival and carry their inbox id; just mark it.
  const inboxId = typeof n.data?.inboxId === 'string' ? n.data.inboxId : undefined;
  if (inboxId) {
    if (read) markRead(inboxId);
    return;
  }
  addNotification({ id: n.id, title: n.title, body: n.body, data: n.data, read });
};

/** notifee events: DELIVERED → list it, PRESS → list it as read and open its screen. */
export const handleNotifeeEvent = ({ type, detail }: { type: EventType; detail: { notification?: NotifeeLike } }) => {
  if (type === EventType.DELIVERED) {
    saveNotifeeNotification(detail.notification, false);
  } else if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    saveNotifeeNotification(detail.notification, true);
    handleNotificationNavigation(detail.notification?.data);
  }
};

export const initializeNotifications = async (deviceId: string) => {
  // 🚨 Do not initialize if no user
  if (!currentUser) {
    console.log('Skipping notification init: user not logged in');
    return;
  }

  // 🚨 Prevent duplicate initialization
  if (initialized) {
    console.log('Notifications already initialized');
    return;
  }

  initialized = true;

  if (!Device.isDevice) {
    console.log('FCM requires a physical device');
    return;
  }

  try {
    await startNotifications(deviceId);
  } catch (error: any) {
    // e.g. Firebase not configured in this build — the app must keep working without push
    initialized = false;
    console.log('Notification init failed:', error?.message ?? error);
  }
};

const startNotifications = async (deviceId: string) => {
  // Request permissions ONLY after login
  const messaging = getMessaging();

  await notifee.requestPermission();
  await requestPermission(messaging);

  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Pickup Notifications',
    importance: AndroidImportance.HIGH,
    sound: 'notification2',
  });

  // Get fresh token AFTER login
  const freshToken = await getToken(messaging);
  const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);

  if (freshToken && freshToken !== storedToken) {
    await SecureStore.setItemAsync(TOKEN_KEY, freshToken);
    await sendTokenToBackend(freshToken, deviceId);
  }

  // Token refresh listener (only once)
  onTokenRefresh(messaging, async newToken => {
    const oldToken = await SecureStore.getItemAsync(TOKEN_KEY);

    if (newToken !== oldToken) {
      await SecureStore.setItemAsync(TOKEN_KEY, newToken);
      await sendTokenToBackend(newToken, deviceId);
    }
  });

  // Foreground notifications (only once)
  onMessage(messaging, async remoteMessage => {
    // Muted in Notification settings: no banner and no inbox entry
    if (isMuted(remoteMessage.data)) return;
    // Record it in the inbox first, so it's listed even if displaying fails
    saveRemoteMessage(remoteMessage);
    const inboxId = remoteMessage.messageId;

    const title =
      remoteMessage.notification?.title ??
      String(remoteMessage.data?.title ?? '');

    const body =
      remoteMessage.notification?.body ??
      String(remoteMessage.data?.body ?? '');

    // data.image carries the sender's avatar (community) or the event image;
    // downloaded with auth so notifee can render it
    const imageName =
      typeof remoteMessage.data?.image === 'string'
        ? remoteMessage.data.image
        : undefined;
    const localImage = await toLocalNotificationImage(imageName);
    const isEvent = remoteMessage.data?.type === 'new_event';

    await notifee.displayNotification({
      title,
      body,
      // Carry the FCM data payload so a tap can route to the right screen,
      // plus the inbox id so the tap marks the inbox entry as read
      data: { ...remoteMessage.data, ...(inboxId ? { inboxId } : {}) },
      android: {
        channelId: CHANNEL_ID,
        pressAction: { id: 'default', launchActivity: 'default' },
        ...(localImage ? { largeIcon: localImage } : {}),
        // Events expand to the full picture; everything else expands the text
        style:
          localImage && isEvent
            ? { type: AndroidStyle.BIGPICTURE, picture: localImage }
            : { type: AndroidStyle.BIGTEXT, text: body },
        actions: [
          {
            title: 'Open App',
            pressAction: {
              id: 'open_app',
              launchActivity: 'default',
            },
          },
        ]
      },
      ...(localImage ? { ios: { attachments: [{ url: localImage }] } } : {}),
    });
  });

  console.log('Notifications initialized AFTER login');

  // notifee shown/tapped while the app is in the foreground (local event
  // reminders are listed when delivered). The background equivalent is
  // registered at startup in notificationBackground.ts.
  notifee.onForegroundEvent(handleNotifeeEvent);

  // Tap on an FCM notification that arrived while the app was backgrounded
  onNotificationOpenedApp(messaging, (remoteMessage) => {
    saveRemoteMessage(remoteMessage, true);
    handleNotificationNavigation(remoteMessage.data);
  });

  // App launched from a quit state by tapping an FCM notification
  getInitialNotification(messaging)
    .then((remoteMessage) => {
      if (!remoteMessage) return;
      saveRemoteMessage(remoteMessage, true);
      handleNotificationNavigation(remoteMessage.data);
    })
    .catch(() => {});

  // App launched from a quit state by tapping a notifee notification
  // (foreground-displayed pushes and local day-of-event reminders)
  notifee.getInitialNotification().then((initial) => {
    if (!initial) return;
    handleNotifeeEvent({ type: EventType.PRESS, detail: { notification: initial.notification } });
  }).catch(() => {});
};

export const sendTokenAfterLogin = async (deviceId: string) => {
  if (!currentUser) return;

  const freshToken = await getToken(getMessaging());
  if (!freshToken) return;

  await SecureStore.setItemAsync(TOKEN_KEY, freshToken);
  await sendTokenToBackend(freshToken, deviceId);
};

const sendTokenToBackend = async (token: string, deviceId: string) => {
  if (!currentUser) return;

  const payload = {
    deviceId: deviceId ?? 'unknown',
    firebaseToken: token,
    userId: currentUser.id,
    loggedBy: currentUser.fullname,
    lastLoginBy: currentUser.fullname,
    status: 0,
  };

  try {
    await postTokenToDatabase(payload);
    console.log('FCM token saved successfully');
  } catch (error: any) {
    console.log('FCM save failed FULL:', 
      error?.response?.data || 
      error?.response || 
      error?.message || 
      error
    );
  }
};

// ─── Community push notifications ────────────────────────────────────────────
// One entry point for every community action; each action gets its own
// title/body and its own audience:
//   new_post → everyone except the poster
//   like / comment → the post's author
//   reply / comment_like → the comment's author

export type CommunityAction =
  | 'new_post'
  | 'like'
  | 'comment'
  | 'reply'
  | 'comment_like';

type CommunityNotificationOptions = {
  postId?: string;
  // caption (new_post) or comment/reply text — quoted in the body
  text?: string;
  // fullname of the post/comment author to notify (like/comment/reply)
  targetAuthor?: string;
  // member id of that author — preferred over the name when posts carry it,
  // since token rows store userId and ids can't collide like names can
  targetUserId?: string;
};

const truncate = (text: string, max = 80) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

const buildCommunityMessage = (
  action: CommunityAction,
  actor: string,
  text?: string,
): { title: string; body: string } => {
  switch (action) {
    case 'new_post':
      return {
        title: '📸 New Community Post',
        body: text
          ? `${actor} shared a new moment: "${truncate(text)}"`
          : `${actor} shared a new moment of devotion`,
      };
    case 'like':
      return {
        title: '❤️ New Like',
        body: `${actor} liked your post`,
      };
    case 'comment':
      return {
        title: '💬 New Comment',
        body: text
          ? `${actor} commented: "${truncate(text)}"`
          : `${actor} commented on your post`,
      };
    case 'reply':
      return {
        title: '↩️ New Reply',
        body: text
          ? `${actor} replied: "${truncate(text)}"`
          : `${actor} replied to your comment`,
      };
    case 'comment_like':
      return {
        title: '❤️ Comment Liked',
        body: text
          ? `${actor} liked your comment: "${truncate(text)}"`
          : `${actor} liked your comment`,
      };
  }
};

// Third-person wording for the broadcast fallback — "liked your post" would
// read wrong for recipients who aren't the author
const buildBroadcastFallbackMessage = (
  action: CommunityAction,
  actor: string,
  author: string,
  text?: string,
): { title: string; body: string } => {
  switch (action) {
    case 'like':
      return { title: '❤️ New Like', body: `${actor} liked ${author}'s post` };
    case 'comment':
      return {
        title: '💬 New Comment',
        body: text
          ? `${actor} commented on ${author}'s post: "${truncate(text)}"`
          : `${actor} commented on ${author}'s post`,
      };
    case 'reply':
      return {
        title: '↩️ New Reply',
        body: text
          ? `${actor} replied to ${author}: "${truncate(text)}"`
          : `${actor} replied to ${author}'s comment`,
      };
    case 'comment_like':
      return {
        title: '❤️ Comment Liked',
        body: `${actor} liked ${author}'s comment`,
      };
    default:
      return buildCommunityMessage(action, actor, text);
  }
};

export const sendCommunityNotification = async (
  action: CommunityAction,
  options: CommunityNotificationOptions = {},
) => {
  if (!currentUser) return;
  const actor = currentUser.fullname || 'A devotee';
  let { title, body } = buildCommunityMessage(action, actor, options.text);

  try {
    // Skip soft-deleted / empty token rows
    const activeTokens = (list: FirebaseTokenTypes[]) =>
      (list ?? []).filter((t) => !!t.firebaseToken && t.status !== 1 && t.userId !== currentUser!.id);

    // Exact userId match first (posts that carry authorId), then fall back to
    // fullname matching for older posts — tolerant of case/whitespace drift
    const matchAuthor = (list: FirebaseTokenTypes[]) => {
      if (options.targetUserId) {
        const byId = list.filter((t) => t.userId === options.targetUserId);
        if (byId.length > 0) return byId;
      }
      if (!options.targetAuthor) return [];
      const sameName = (name?: string) =>
        !!name &&
        name.trim().toLowerCase() === options.targetAuthor!.trim().toLowerCase();
      return list.filter((t) => sameName(t.loggedBy) || sameName(t.lastLoginBy));
    };

    let targets = activeTokens(await getNotificationTokens());

    // Targeted actions go only to the author's devices
    if (action !== 'new_post' && (options.targetUserId || options.targetAuthor)) {
      let authorTargets = matchAuthor(targets);

      // Fallback 1: the cached table may be stale (author logged in on a new
      // device after it was loaded) — refetch once and rematch
      if (authorTargets.length === 0) {
        console.log(
          `Community "${action}": no cached device for "${options.targetAuthor}" — refetching token table`,
        );
        const fresh = await getFirebaseToken();
        setFirebaseTokensForNotifications(fresh ?? []);
        targets = activeTokens(fresh ?? []);
        authorTargets = matchAuthor(targets);
      }

      if (authorTargets.length > 0) {
        targets = authorTargets;
      } else {
        // Fallback 2: the author has no registered device at all — broadcast
        // to everyone instead so the action is still announced, reworded in
        // third person for the general audience
        console.log(
          `Community "${action}": "${options.targetAuthor}" has no device — falling back to broadcast`,
        );
        ({ title, body } = buildBroadcastFallbackMessage(
          action,
          actor,
          options.targetAuthor ?? 'a devotee',
          options.text,
        ));
      }
    }

    const tokens = [...new Set(targets.map((t) => t.firebaseToken))];

    if (tokens.length === 0) {
      console.log(
        `Community "${action}" notification skipped: no registered devices at all`,
      );
      return;
    }
    console.log(`Community "${action}" notification → ${tokens.length} device(s)`);

    await postNotification({
      token: tokens,
      title,
      body,
      channelId: CHANNEL_ID,
      data: {
        type: action,
        ...(options.postId ? { postId: options.postId } : {}),
        // Actor's avatar — receiving devices show who did it
        ...(currentUser!.images ? { image: currentUser!.images } : {}),
      },
    });
  } catch (error: any) {
    // Notifications are best-effort — never block the community action itself
    console.log(`Community "${action}" notification failed:`, error?.message ?? error);
  }
};

// ─── New member signup notification ──────────────────────────────────────────
// Sent when a signup lands as a pending member. Only devices belonging to
// members whose role can approve (Admin / President) are notified. Signup
// happens logged out, so there is no currentUser here — approvers are resolved
// by cross-referencing the member list with the token table.

const APPROVER_ROLES = ['ADMIN', 'PRESIDENT'];

export const sendNewMemberNotification = async (newMember: Partial<Member>) => {
  try {
    const [allTokens, members] = await Promise.all([
      getFirebaseToken(),
      MemberMaster.getAct(),
    ]);
    const approvers = members.filter((m) =>
      APPROVER_ROLES.includes(m.roleName?.trim().toUpperCase() ?? ''),
    );
    const approverIds = new Set(approvers.map((m) => m.id));
    const approverNames = new Set(
      approvers.map((m) => m.fullname?.trim().toLowerCase()),
    );

    // Match by userId, with the usual fullname fallback for older token rows
    const isApproverDevice = (t: FirebaseTokenTypes) =>
      approverIds.has(t.userId) ||
      approverNames.has(t.loggedBy?.trim().toLowerCase() ?? '') ||
      approverNames.has(t.lastLoginBy?.trim().toLowerCase() ?? '');

    const tokens = [
      ...new Set(
        allTokens
          .filter((t) => !!t.firebaseToken && t.status !== 1 && isApproverDevice(t))
          .map((t) => t.firebaseToken),
      ),
    ];

    console.log(tokens);
    

    if (tokens.length === 0) {
      console.log('New member notification skipped: no Admin/President devices found');
      return;
    }
    console.log(`New member notification → ${tokens.length} approver device(s)`);

    const payload = {
      token: tokens,
      title: '🙏 New Member Request',
      body: `${newMember.fullname?.trim() || 'A new devotee'} has signed up and is awaiting approval`,
      channelId: CHANNEL_ID,
      data: { type: 'new_member' },
    };
    console.log(payload);
    
    await postNotification(payload);
  } catch (error: any) {
    // Best-effort — a failed notification must never break the signup itself
    console.log('New member notification failed:', error?.message ?? error);
  }
};

// ─── Event notifications ─────────────────────────────────────────────────────

// Safe date-only parse — eventDate may be "YYYY-MM-DD" or a full ISO string,
// and new Date("YYYY-MM-DD") lands on UTC midnight which can shift the day.
const parseEventDate = (eventDate: string): Date | null => {
  const [datePart] = (eventDate ?? '').split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

// "18:00:00" → "6:00 PM"
const formatTime12h = (t?: string): string => {
  const match = t?.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  let h = Number(match[1]);
  const m = match[2];
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
};

const eventDateLabel = (eventDate: string): string => {
  const d = parseEventDate(eventDate);
  return d
    ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
};

// Broadcast a "new event" push to every registered device except the creator's
export const sendEventCreatedNotification = async (event: TempleEvent) => {
  if (!currentUser) return;

  const details = [
    eventDateLabel(event.eventDate) ? `📅 ${eventDateLabel(event.eventDate)}` : '',
    event.venue ? `📍 ${event.venue}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');

  try {
    const allTokens = await getNotificationTokens();
    const tokens = [
      ...new Set(
        allTokens
          .filter(
            (t) => !!t.firebaseToken && t.status !== 1 && t.userId !== currentUser!.id,
          )
          .map((t) => t.firebaseToken),
      ),
    ];
    if (tokens.length === 0) return;

    await postNotification({
      token: tokens,
      title: '🛕 New Temple Event',
      body: details ? `${event.eventName} — ${details}` : event.eventName,
      channelId: CHANNEL_ID,
      data: {
        type: 'new_event',
        ...(event.id ? { eventId: event.id } : {}),
        // Event banner — receiving devices show which event this is
        ...(event.image ? { image: event.image } : {}),
      },
    });
  } catch (error: any) {
    console.log('New event notification failed:', error?.message ?? error);
  }
};

// ─── Announcement notification ───────────────────────────────────────────────
// Broadcast a new announcement to every registered device except the poster's.

export const sendAnnouncementNotification = async (a: { title: string; message: string; important: boolean }) => {
  if (!currentUser) return;
  try {
    const allTokens = await getNotificationTokens();
    const tokens = [
      ...new Set(
        allTokens
          .filter((t) => !!t.firebaseToken && t.status !== 1 && t.userId !== currentUser!.id)
          .map((t) => t.firebaseToken),
      ),
    ];
    if (tokens.length === 0) {
      console.log('Announcement notification skipped: no registered devices');
      return;
    }
    await postNotification({
      token: tokens,
      title: `${a.important ? '📢 Important: ' : '📢 '}${a.title}`,
      body: truncate(a.message, 140),
      channelId: CHANNEL_ID,
      data: { type: 'announcement' },
    });
  } catch (error: any) {
    // Best-effort — the announcement is already saved
    console.log('Announcement notification failed:', error?.message ?? error);
  }
};

// Schedule a local day-of-event reminder on THIS device for every upcoming
// event. Fires at the event's start time (8:00 AM when none is set). Stable
// per-event ids make rescheduling idempotent: calling this again after every
// fetch updates changed events and cancels reminders for removed ones.
export const scheduleEventDayReminders = async (events: TempleEvent[]) => {
  // Turned off in Notification settings — drop any already scheduled
  if (!isNotificationWanted('event_day')) return cancelEventDayReminders();
  try {
    // Idempotent — ensures the channel exists even before full init
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Pickup Notifications',
      importance: AndroidImportance.HIGH,
      sound: 'notification2',
    });

    const now = Date.now();
    const scheduled = new Set<string>();

    for (const event of events) {
      if (!event.id || event.status === 1) continue;

      const day = parseEventDate(event.eventDate);
      if (!day) continue;
      const timeMatch = event.startTime?.match(/^(\d{1,2}):(\d{2})/);
      const fireAt = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        timeMatch ? Number(timeMatch[1]) : 8,
        timeMatch ? Number(timeMatch[2]) : 0,
      ).getTime();
      if (fireAt <= now) continue;

      const notificationId = `event-${event.id}`;
      scheduled.add(notificationId);

      const time = formatTime12h(event.startTime);
      const body =
        `${event.eventName} is today` +
        (time ? ` at ${time}` : '') +
        (event.venue ? ` — ${event.venue}` : '');

      const trigger: TimestampTrigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: fireAt,
      };
      // Cached now so the picture is on disk when the reminder fires
      const localImage = await toLocalNotificationImage(event.image);
      await notifee.createTriggerNotification(
        {
          id: notificationId,
          title: '🛕 Event Today',
          body,
          android: {
            channelId: CHANNEL_ID,
            pressAction: { id: 'default', launchActivity: 'default' },
            ...(localImage ? { largeIcon: localImage } : {}),
            style: localImage
              ? { type: AndroidStyle.BIGPICTURE, picture: localImage }
              : { type: AndroidStyle.BIGTEXT, text: body },
          },
          data: {
            type: 'event_day',
            eventId: event.id,
          },
          ...(localImage ? { ios: { attachments: [{ url: localImage }] } } : {}),
        },
        trigger,
      );
    }

    // Drop reminders for events that were deleted or moved to the past
    const existing = await notifee.getTriggerNotificationIds();
    for (const id of existing) {
      if (id.startsWith('event-') && !scheduled.has(id)) {
        await notifee.cancelTriggerNotification(id);
      }
    }
  } catch (error: any) {
    console.log('Event reminder scheduling failed:', error?.message ?? error);
  }
};

/** Cancel every scheduled day-of-event reminder on this phone. */
export const cancelEventDayReminders = async () => {
  try {
    const ids = await notifee.getTriggerNotificationIds();
    await Promise.all(ids.filter((id) => id.startsWith('event-')).map((id) => notifee.cancelTriggerNotification(id)));
  } catch (error: any) {
    console.log('Cancelling event reminders failed:', error?.message ?? error);
  }
};

/** How many day-of-event reminders are waiting to fire on this phone. */
export const countEventDayReminders = async () => {
  try {
    return (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith('event-')).length;
  } catch {
    return 0;
  }
};

/** The phone's notification settings for this app (Android: the app's channel, for sound and vibration). */
export const openSystemNotificationSettings = async (channel = false) => {
  try {
    await notifee.openNotificationSettings(channel && Platform.OS === 'android' ? CHANNEL_ID : undefined);
  } catch {
    await Linking.openSettings().catch(() => {});
  }
};

/** Show a notification on this phone right now, to check alerts appear and make a sound. */
export const sendTestNotification = async () => {
  await notifee.createChannel({ id: CHANNEL_ID, name: 'Pickup Notifications', importance: AndroidImportance.HIGH, sound: 'notification2' });
  await notifee.displayNotification({
    title: '🔔 Test notification',
    body: 'Notifications are working on this phone. Jai Shri Shyam 🙏',
    data: { type: 'test' },
    android: { channelId: CHANNEL_ID, pressAction: { id: 'default', launchActivity: 'default' } },
  });
};

export const resetNotificationService = async () => {
  initialized = false;
  currentUser = null;
  pendingNotificationNav = null;

  // Delete the FCM token so this phone stops receiving the signed-out member's pushes
  try {
    await deleteToken(getMessaging());
  } catch {
    // Firebase unavailable in this build — nothing to delete
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
};