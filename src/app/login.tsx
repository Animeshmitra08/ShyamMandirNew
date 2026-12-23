import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LOCAL_IMAGES } from '../data/images';
import { TEMPLE } from '../data/seed';
import { useAuth } from '../context/AuthContext';
import { colors, gradients, radius, shadow } from '../theme';
import { Icon } from '../components/Icon';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordRef = useRef<any>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Once the keyboard is up, scroll so the whole form card (inputs + Sign In) sits above it.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => sub.remove();
  }, []);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleLogin = async () => {
    setError('');
    const trimmedUser = username.trim();
    const trimmedPass = password.trim();

    if (!trimmedUser || !trimmedPass) {
      setError('Please enter both username and password');
      shake();
      return;
    }

    setLoading(true);
    try {
      await login({ username: trimmedUser, password: trimmedPass });
      // Navigation is handled by the root layout after auth state changes
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.response?.data ??
        err?.message ??
        'Login failed. Please try again.';
      setError(typeof msg === 'string' ? msg : 'Login failed. Please try again.');
      shake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={gradients.splash}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.fill}
    >
      {/* Android is always edge-to-edge (SDK 58), so the window no longer resizes for the
          keyboard — KeyboardAvoidingView needs an explicit behavior on both platforms. */}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Branding ─── */}
          <View style={styles.brand}>
            <View style={styles.logoFrame}>
              <Image source={LOCAL_IMAGES.deity} style={styles.logo} contentFit="cover" />
            </View>
            <Text style={styles.hi}>{TEMPLE.nameHi}</Text>
            <Text style={styles.en}>{TEMPLE.nameEn.toUpperCase()}</Text>
            <Text style={styles.jai}>{TEMPLE.jaikara}</Text>
          </View>

          {/* ─── Form Card ─── */}
          <Animated.View
            style={[styles.card, { transform: [{ translateX: shakeAnim }] }]}
          >
            <Text style={styles.cardTitle}>Welcome Back</Text>
            <Text style={styles.cardSub}>Sign in to continue</Text>

            {/* Username */}
            <View style={styles.inputWrap}>
              <Icon name="account-outline" size={20} color={colors.muted} />
              <TextInput
                style={styles.input}
                placeholder="Username"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                value={username}
                onChangeText={(t) => {
                  setUsername(t);
                  if (error) setError('');
                }}
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
            </View>

            {/* Password */}
            <View style={styles.inputWrap}>
              <Icon name="lock-outline" size={20} color={colors.muted} />
              <TextInput
                ref={passwordRef}
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.muted}
                secureTextEntry={!showPassword}
                returnKeyType="go"
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (error) setError('');
                }}
                onSubmitEditing={handleLogin}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={10}
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.muted}
                />
              </Pressable>
            </View>

            {/* Error */}
            {error ? (
              <View style={styles.errorRow}>
                <Icon name="alert-circle-outline" size={16} color={colors.red} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Login Button */}
            <Pressable
              style={({ pressed }) => [
                styles.btn,
                pressed && { opacity: 0.85 },
                loading && { opacity: 0.7 },
              ]}
              onPress={handleLogin}
              disabled={loading}
            >
              <LinearGradient
                colors={gradients.saffron}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnGradient}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.btnText}>Sign In</Text>
                )}
              </LinearGradient>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  /* branding */
  brand: { alignItems: 'center', marginBottom: 32 },
  logoFrame: {
    width: 120,
    height: 120,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.9)',
    overflow: 'hidden',
    backgroundColor: '#B65A1A',
    ...shadow(2),
  },
  logo: { width: '100%', height: '100%' },
  hi: { color: colors.white, fontSize: 24, fontWeight: '700', marginTop: 20 },
  en: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    letterSpacing: 5,
    marginTop: 4,
  },
  jai: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: 10,
  },

  /* card */
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 24,
    ...shadow(2),
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  cardSub: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24,
  },

  /* inputs */
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    marginLeft: 10,
    height: '100%',
  },

  /* error */
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  errorText: { color: colors.red, fontSize: 13, flex: 1 },

  /* button */
  btn: {
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginTop: 4,
  },
  btnGradient: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  btnText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
