import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import notifee, { AuthorizationStatus } from 'react-native-notify-kit';
import { openSystemNotificationSettings } from '../Services/NotificationServices';

export type PermissionKey = 'notifications' | 'photos' | 'camera';
export type PermissionStatus = 'granted' | 'limited' | 'undetermined' | 'denied' | 'unknown';
export type PermissionState = { status: PermissionStatus; canAskAgain: boolean };

type Statuses = Record<PermissionKey, PermissionState>;

const UNKNOWN: PermissionState = { status: 'unknown', canAskAgain: false };

function fromExpo(p: ImagePicker.PermissionResponse | ImagePicker.MediaLibraryPermissionResponse): PermissionState {
  const limited = 'accessPrivileges' in p && p.accessPrivileges === 'limited';
  const status: PermissionStatus = p.status === 'granted' ? (limited ? 'limited' : 'granted') : p.status === 'denied' ? 'denied' : 'undetermined';
  return { status, canAskAgain: p.canAskAgain };
}

async function notificationState(): Promise<PermissionState> {
  try {
    const s = await notifee.getNotificationSettings();
    switch (s.authorizationStatus) {
      case AuthorizationStatus.AUTHORIZED: return { status: 'granted', canAskAgain: false };
      case AuthorizationStatus.PROVISIONAL: return { status: 'limited', canAskAgain: true };
      case AuthorizationStatus.NOT_DETERMINED: return { status: 'undetermined', canAskAgain: true };
      default: return { status: 'denied', canAskAgain: false };
    }
  } catch {
    return UNKNOWN; // notifications module missing in this build (e.g. Expo Go)
  }
}

const safe = (p: Promise<PermissionState>) => p.catch(() => UNKNOWN);

async function readAll(): Promise<Statuses> {
  const [notifications, photos, camera] = await Promise.all([
    notificationState(),
    safe(ImagePicker.getMediaLibraryPermissionsAsync().then(fromExpo)),
    safe(ImagePicker.getCameraPermissionsAsync().then(fromExpo)),
  ]);
  return { notifications, photos, camera };
}

/**
 * Current status of each permission the app uses. Re-checked when the screen gains focus
 * and when the app returns to the foreground (e.g. after changing it in phone settings).
 */
export function usePermissions() {
  const [statuses, setStatuses] = useState<Statuses | null>(null);
  const refresh = useCallback(() => {
    readAll().then(setStatuses).catch(() => {});
  }, []);

  useFocusEffect(refresh);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  /** Ask for it if the phone still allows asking; otherwise open the phone's settings. */
  const request = useCallback(
    async (key: PermissionKey) => {
      const current = statuses?.[key];
      const canAsk = current?.status === 'undetermined' || (current?.status === 'denied' && current.canAskAgain);
      try {
        if (key === 'notifications') {
          if (current?.status === 'undetermined') await notifee.requestPermission();
          else await openSystemNotificationSettings();
        } else if (canAsk) {
          await (key === 'photos' ? ImagePicker.requestMediaLibraryPermissionsAsync() : ImagePicker.requestCameraPermissionsAsync());
        } else {
          await Linking.openSettings();
        }
      } catch {
        await Linking.openSettings().catch(() => {});
      }
      refresh();
    },
    [statuses, refresh],
  );

  return { statuses, refresh, request };
}

export const STATUS_LOOK: Record<PermissionStatus, { label: string; color: string; bg: string }> = {
  granted: { label: 'Allowed', color: '#1F7A3F', bg: '#E3F4E8' },
  limited: { label: 'Limited', color: '#8A5A00', bg: '#FFF1D6' },
  undetermined: { label: 'Not asked', color: '#6B5B4E', bg: '#F1E8DF' },
  denied: { label: 'Blocked', color: '#B3261E', bg: '#FDE8E6' },
  unknown: { label: 'Unavailable', color: '#6B5B4E', bg: '#F1E8DF' },
};
