import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef, type ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';
import { LOCAL_IMAGES } from '../data/images';
import { colors, gradients, radius, shadow } from '../theme';
import { Icon, type IconName } from './Icon';

/* Shared look for the login and registration screens. */

/** Cream mandala photo filling the screen, with a soft warm wash so text stays readable. */
export function AuthBackground({ children }: { children: ReactNode }) {
  return (
    <View style={styles.fill}>
      <Image source={LOCAL_IMAGES.loginBg} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['rgba(255,247,238,0)', 'rgba(255,247,238,0.35)', 'rgba(253,235,213,0.75)']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

type AuthInputProps = TextInputProps & {
  icon: IconName;
  label: string;
  error?: string | null;
  /** Adds a show/hide eye button and hides the text. */
  password?: boolean;
};

/** Labelled input with an icon; the border turns saffron while focused and red on error. */
export const AuthInput = forwardRef<TextInputInstance, AuthInputProps>(function AuthInput({ icon, label, error, password, onFocus, onBlur, style, ...props }, ref) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const tint = error ? colors.red : focused ? colors.saffron : colors.muted;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[styles.label, focused && { color: colors.ember }]}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputFocused, !!error && styles.inputError]}>
        <Icon name={icon} size={19} color={tint} />
        <TextInput
          ref={ref}
          style={[styles.input, style]}
          placeholderTextColor={colors.faint}
          secureTextEntry={password && hidden}
          accessibilityLabel={label}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          {...props}
        />
        {password ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={19} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
});

/** Full-width saffron gradient button. */
export function AuthButton({ label, icon, onPress, loading, disabled }: { label: string; icon?: IconName; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: loading || disabled }}
      style={({ pressed }) => [styles.btn, pressed && { transform: [{ scale: 0.98 }] }, (loading || disabled) && { opacity: 0.7 }]}
    >
      <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.btnInner}>
        {loading ? (
          <ActivityIndicator color={colors.white} size="small" />
        ) : (
          <>
            <Text style={styles.btnText}>{label}</Text>
            {icon ? <Icon name={icon} size={19} color={colors.white} /> : null}
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}

/** Round deity photo with a saffron ring — the temple's mark on the auth screens. */
export function TempleMark({ size = 96 }: { size?: number }) {
  return (
    <LinearGradient colors={gradients.saffron} style={[styles.markRing, { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2 }]}>
      <View style={[styles.markInner, { width: size + 2, height: size + 2, borderRadius: (size + 2) / 2 }]}>
        <Image source={LOCAL_IMAGES.deity} style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }} contentFit="cover" />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.cream },
  label: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft, marginBottom: 6, marginLeft: 2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,247,238,0.9)',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: '#F0E0CE',
    paddingHorizontal: 14,
    height: 52,
  },
  // Colours only: adding a shadow/elevation on focus makes Android rebuild the input's
  // container mid-tap, which drops focus and closes the keyboard straight away.
  inputFocused: { borderColor: colors.saffron, backgroundColor: colors.white },
  inputError: { borderColor: colors.red, backgroundColor: '#FFF6F5' },
  input: { flex: 1, height: '100%', fontSize: 15, color: colors.ink },
  fieldError: { color: colors.red, fontSize: 12, marginTop: 5, marginLeft: 2 },
  btn: { borderRadius: radius.md, overflow: 'hidden', ...shadow(2, colors.ember) },
  btnInner: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { color: colors.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  markRing: { alignItems: 'center', justifyContent: 'center', ...shadow(3, colors.ember) },
  markInner: { backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
