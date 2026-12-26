import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Application from 'expo-application';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { ToastHost } from '../components/Toast';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { useNotificationPrefs } from '../data/notificationPrefs';
import { reloadNotificationsFromDisk } from '../data/notifications';
import { memberAccess, useEvents } from '../data/remote';
import {
  cancelEventDayReminders,
  clearNotificationNavigator,
  initializeNotifications,
  scheduleEventDayReminders,
  setCurrentUserForNotifications,
  setNotificationNavigator,
} from '../Services/NotificationServices';
import { hydrate } from '../store';
import { colors } from '../theme';
import type { TempleEvent } from '../types';
import type { Event as ApiEvent } from '../types/EventTypes';
import { toApiDate } from '../utils/apiFormat';
import { useScreenScrolled } from '../utils/scrolledScreens';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Stable id for this phone, saved with its push token so the server can tell devices apart. */
async function deviceId(): Promise<string> {
  try {
    if (Platform.OS === 'android') return Application.getAndroidId() || 'unknown';
    return (await Application.getIosIdForVendorAsync()) ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Screens with a white top bar, where the app's white status bar icons would be invisible,
 * so they get black icons instead. Every other screen has a saffron header and keeps white icons.
 */
const DARK_STATUS_BAR_ROUTES = ['add-event', 'add-seva', 'create-post', 'role-form', 'member-form', 'announcement-form', 'login', 'register', 'approval'];

/** The scheduler reads the API's event fields; rebuild just those from the app's event. */
const toReminderEvent = (e: TempleEvent) =>
  ({
    id: e.id,
    eventName: e.title,
    eventDate: toApiDate(e.date),
    startTime: e.time ? `${e.time}:00` : '',
    venue: e.location,
    image: e.image ?? '',
    status: 0,
  }) as ApiEvent;

/**
 * Day-of-event reminders: rescheduled whenever the event list changes, cancelled when turned off
 * in Notification settings. Rendered only for a signed-in member, so the event list isn't fetched
 * before login.
 */
function EventReminders() {
  const { data: events } = useEvents();
  const remindersOn = useNotificationPrefs().eventReminders;
  useEffect(() => {
    if (!remindersOn) cancelEventDayReminders();
    else if (events) scheduleEventDayReminders(events.map(toReminderEvent));
  }, [events, remindersOn]);
  return null;
}

function RootNavigator() {
  const { isLoading, user } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  // Picked from the screen on top right now, so going back always restores the right style
  // (resetting it from the closing screen's cleanup was unreliable with native modals).
  // Home and the profile screens get a white band behind the status bar once their header scrolls under it.
  const route = segments[0] === '(tabs)' ? ((segments as string[])[1] ?? 'index') : (segments[0] ?? '');
  const scrolledUnder = useScreenScrolled(route);
  const statusBarStyle = DARK_STATUS_BAR_ROUTES.includes(route) || scrolledUnder ? 'dark' : 'light';

  // Pending, rejected and removed members can sign in but only see the approval status screen.
  const access = user ? memberAccess(user) : null;
  const approved = access === 'active';

  useEffect(() => {
    if (isLoading) return;

    // Screens a signed-out visitor may use.
    const inAuthGroup = segments[0] === 'login' || segments[0] === 'register';
    const onApproval = segments[0] === 'approval';

    if (!user && !inAuthGroup) {
      // Not signed in → send to login
      router.replace('/login');
    } else if (user && !approved && !onApproval) {
      // Signed in but not approved (yet) → status screen only
      router.replace('/approval');
    } else if (user && approved && (inAuthGroup || onApproval)) {
      // Signed in and approved → send to main tabs
      router.replace('/(tabs)');
    }
  }, [isLoading, user, approved, segments]);

  // Push notifications: start once an approved member is signed in, and let notification taps navigate.
  const userId = user?.id;
  useEffect(() => {
    if (!user || !approved) return;
    setCurrentUserForNotifications(user);
    setNotificationNavigator((href) => router.push(href));
    deviceId().then(initializeNotifications).catch(() => {});
    return clearNotificationNavigator;
    // Restart only when a different member signs in or gets approved, not on every profile edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, approved]);

  // Pushes saved by the background handler while the app was closed appear when it reopens.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') reloadNotificationsFromDisk();
    });
    return () => sub.remove();
  }, []);

  return (
    <>
    <StatusBar style={statusBarStyle} animated />
    {user && approved ? <EventReminders /> : null}
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="login" options={{ animation: 'fade' }} />
      <Stack.Screen name="register" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="approval" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="index" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen
        name="create-post"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="add-event" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="add-seva" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="member-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="role-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="announcement-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    hydrate().finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <AuthProvider>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {/* The status bar style is set in RootNavigator, per screen. */}
        <RootNavigator />
        <ToastHost />
      </View>
    </AuthProvider>
  );
}
