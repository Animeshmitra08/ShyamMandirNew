import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import notifee from 'react-native-notify-kit';
import { handleNotifeeEvent, saveRemoteMessage } from './NotificationServices';

/**
 * Background notification handlers. Firebase and notifee require these to be registered
 * before the app renders (they may run headlessly while the app is closed), so this file
 * is imported from the root `index.js` ahead of `expo-router/entry`.
 *
 * Each handler records the notification in the on-device inbox (data/notifications.ts).
 */
try {
  // A push arrived while the app was in the background or closed. The system shows it;
  // here it's only saved so it appears in the inbox.
  setBackgroundMessageHandler(getMessaging(), async (message) => {
    saveRemoteMessage(message);
  });
} catch (error: any) {
  // Firebase not configured in this build — push simply won't work; the app still runs.
  console.log('Background push handler not registered:', error?.message ?? error);
}

// A notifee notification (local event reminder) was shown or tapped while the app was in the background.
notifee.onBackgroundEvent(async (event) => {
  handleNotifeeEvent(event);
});
