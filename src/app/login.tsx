import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthBackground, AuthButton, AuthInput, TempleMark } from '../components/AuthUI';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { TEMPLE } from '../data/seed';
import { colors, radius, shadow } from '../theme';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordRef = useRef<TextInputInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Animated values live in state (created once) so they're never read from a ref during render.
  const [enter] = useState(() => new Animated.Value(0));
  const [shakeX] = useState(() => new Animated.Value(0));

  // Entrance: the temple mark settles in, then the card rises.
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter]);

  // Once the keyboard is up, scroll so the whole form (inputs + Sign In) sits above it.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scrollRef.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  const shake = () => {
    Animated.sequence(
      [12, -12, 8, -8, 0].map((toValue) => Animated.timing(shakeX, { toValue, duration: 60, useNativeDriver: true })),
    ).start();
  };

  const handleLogin = async () => {
    setError('');
    const user = username.trim();
    const pass = password.trim();
    if (!user || !pass) {
      setError('Please enter both username and password');
      shake();
      return;
    }
    setLoading(true);
    try {
      await login({ username: user, password: pass });
      // Navigation is handled by the root layout after auth state changes
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.response?.data ?? err?.message ?? 'Login failed. Please try again.';
      setError(typeof msg === 'string' ? msg : 'Login failed. Please try again.');
      shake();
    } finally {
      setLoading(false);
    }
  };

  // Built once, so typing doesn't re-attach the native animations.
  const { markStyle, cardStyle } = useMemo(
    () => ({
      markStyle: {
        opacity: enter,
        transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
      },
      cardStyle: {
        opacity: enter.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] }),
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { translateX: shakeX }],
      },
    }),
    [enter, shakeX],
  );

  return (
    <AuthBackground>
      {/* Android is always edge-to-edge (SDK 58), so the window doesn't resize for the keyboard.
          "padding" on both platforms: "height" resizes the screen as the keyboard opens, which can
          bounce back and forth on Android and close the keyboard again. */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 72, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Branding ─── */}
          <Animated.View style={[styles.brand, markStyle]}>
            <TempleMark size={92} />
            <Text style={styles.hi}>{TEMPLE.nameHi}</Text>
            <Text style={styles.en}>{TEMPLE.nameEn.toUpperCase()}</Text>
            <View style={styles.jaiPill}>
              <Icon name="flower-tulip" size={13} color={colors.ember} />
              <Text style={styles.jai}>{TEMPLE.jaikara}</Text>
            </View>
          </Animated.View>

          {/* ─── Form card ─── */}
          <Animated.View style={[styles.card, cardStyle]}>
            <Text style={styles.cardTitle}>Welcome back 🙏</Text>
            <Text style={styles.cardSub}>Sign in to your member account</Text>

            <AuthInput
              icon="account-outline"
              label="Username"
              placeholder="Enter your username"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              value={username}
              onChangeText={(t) => { setUsername(t); if (error) setError(''); }}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <AuthInput
              ref={passwordRef}
              icon="lock-outline"
              label="Password"
              placeholder="Enter your password"
              password
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              value={password}
              onChangeText={(t) => { setPassword(t); if (error) setError(''); }}
              onSubmitEditing={handleLogin}
            />

            {error ? (
              <View style={styles.errorRow} accessibilityLiveRegion="polite">
                <Icon name="alert-circle-outline" size={16} color={colors.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={{ marginTop: 6 }}>
              <AuthButton label="Sign In" icon="arrow-right" onPress={handleLogin} loading={loading} />
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>New here?</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              onPress={() => router.push('/register')}
              style={({ pressed }) => [styles.registerBtn, pressed && { backgroundColor: colors.creamDeep }]}
              accessibilityRole="button"
              accessibilityLabel="Register as a new member"
            >
              <Icon name="account-plus-outline" size={19} color={colors.ember} />
              <Text style={styles.registerText}>Register as a new member</Text>
            </Pressable>
            <Text style={styles.registerNote}>Membership requests are approved by the temple committee.</Text>
          </Animated.View>

          <Text style={styles.footer}>
            <Icon name="map-marker-outline" size={12} color={colors.brownInk} /> {TEMPLE.nameEn} · {TEMPLE.city}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 22 },

  brand: { alignItems: 'center', marginBottom: 26 },
  hi: { color: colors.brown, fontSize: 26, fontWeight: '800', marginTop: 16 },
  en: { color: colors.brownInk, fontSize: 11.5, fontWeight: '600', letterSpacing: 5, marginTop: 4 },
  jaiPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: '#F3DCC3' },
  jai: { color: colors.ember, fontSize: 12.5, fontWeight: '600', fontStyle: 'italic' },

  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(242,140,40,0.15)',
    padding: 22,
    ...shadow(3),
  },
  cardTitle: { fontSize: 23, fontWeight: '800', color: colors.ink },
  cardSub: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 22 },

  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, padding: 10, borderRadius: radius.sm, backgroundColor: '#FFF1F0' },
  errorText: { color: colors.red, fontSize: 13, flex: 1 },

  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.line },
  dividerText: { fontSize: 12, color: colors.muted, fontWeight: '600' },

  registerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.saffron, backgroundColor: colors.cream },
  registerText: { color: colors.ember, fontSize: 15, fontWeight: '700' },
  registerNote: { fontSize: 11.5, color: colors.muted, textAlign: 'center', marginTop: 10 },

  footer: { color: colors.brownInk, fontSize: 12.5, marginTop: 22, opacity: 0.8 },
});
