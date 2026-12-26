import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Application from 'expo-application';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { ToastHost } from '../components/Toast';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { reloadNotificationsFromDisk } from '../data/notifications';
import {
  clearNotificationNavigator,
  initializeNotifications,
  setCurrentUserForNotifications,
  setNotificationNavigator,
} from '../Services/NotificationServices';
import { hydrate } from '../store';
import { colors } from '../theme';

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
const DARK_STATUS_BAR_ROUTES = ['add-event', 'add-seva', 'create-post', 'role-form', 'member-form', 'announcement-form'];

function RootNavigator() {
  const { isLoading, user } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  // Picked from the screen on top right now, so going back always restores the right style
  // (resetting it from the closing screen's cleanup was unreliable with native modals).
  const statusBarStyle = DARK_STATUS_BAR_ROUTES.includes(segments[0] ?? '') ? 'dark' : 'light';

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'login';

    if (!user && !inAuthGroup) {
      // Not signed in → send to login
      router.replace('/login');
    } else if (user && inAuthGroup) {
      // Signed in → send to main tabs
      router.replace('/(tabs)');
    }
  }, [isLoading, user, segments]);

  // Push notifications: start once a member is signed in, and let notification taps navigate.
  const userId = user?.id;
  useEffect(() => {
    if (!user) return;
    setCurrentUserForNotifications(user);
    setNotificationNavigator((href) => router.push(href));
    deviceId().then(initializeNotifications).catch(() => {});
    return clearNotificationNavigator;
    // Restart only when a different member signs in, not on every profile edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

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
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="login" options={{ animation: 'fade' }} />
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
