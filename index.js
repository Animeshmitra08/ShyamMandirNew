// App entry. Background notification handlers must be registered before the app starts
// (they can run while the app is closed), so they load first, then Expo Router as usual.
import './src/Services/notificationBackground';
import 'expo-router/entry';
