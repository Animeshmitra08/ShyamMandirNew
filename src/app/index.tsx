import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LOCAL_IMAGES } from '../data/images';
import { TEMPLE } from '../data/seed';
import { useAuth } from '../context/AuthContext';
import { colors, gradients } from '../theme';

/** Branded launch screen recreated from the original: deity darshan, glow, loading dots. */
export default function Splash() {
  const { user, isLoading } = useAuth();
  const enter = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  const done = useRef(false);

  const go = () => {
    if (done.current) return;
    done.current = true;
    if (user) {
      router.replace('/(tabs)');
    } else {
      router.replace('/login');
    }
  };

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    ).start();
    Animated.loop(
      Animated.stagger(
        180,
        dots.map((d) =>
          Animated.sequence([
            Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(d, { toValue: 0.3, duration: 300, useNativeDriver: true }),
          ]),
        ),
      ),
    ).start();
  }, []);

  // Navigate after animation + auth hydration complete
  useEffect(() => {
    if (isLoading) return;
    const t = setTimeout(go, 2400);
    return () => clearTimeout(t);
  }, [isLoading]);

  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Pressable style={{ flex: 1 }} onPress={go} accessibilityLabel="Continue to app">
      <LinearGradient colors={gradients.splash} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.fill}>
        <Image source={LOCAL_IMAGES.templeSilhouette} style={styles.silhouette} contentFit="contain" />
        <Animated.View style={[styles.center, { opacity: enter, transform: [{ scale }] }]}>
          <Animated.View style={[styles.glow, { transform: [{ scale: glowScale }] }]} />
          <View style={styles.frame}>
            <Image source={LOCAL_IMAGES.deity} style={styles.deity} contentFit="cover" />
          </View>
          <Text style={styles.hi}>{TEMPLE.nameHi}</Text>
          <Text style={styles.en}>{TEMPLE.nameEn.toUpperCase()}</Text>
          <Text style={styles.jai}>{TEMPLE.jaikara}</Text>
          <View style={styles.dots}>
            {dots.map((d, i) => (
              <Animated.View key={i} style={[styles.dot, { opacity: d }]} />
            ))}
          </View>
        </Animated.View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', marginTop: -60 },
  glow: { position: 'absolute', top: -36, width: 284, height: 284, borderRadius: 142, backgroundColor: 'rgba(255,214,150,0.35)' },
  frame: { width: 212, height: 212, borderRadius: 30, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', overflow: 'hidden', backgroundColor: '#B65A1A' },
  deity: { width: '100%', height: '100%' },
  hi: { color: colors.white, fontSize: 26, fontWeight: '700', marginTop: 54 },
  en: { color: 'rgba(255,255,255,0.88)', fontSize: 13, letterSpacing: 6, marginTop: 6 },
  jai: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontStyle: 'italic', marginTop: 16 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 26 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  silhouette: { position: 'absolute', bottom: 0, width: '100%', height: 200, opacity: 0.14 },
});
