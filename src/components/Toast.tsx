import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '../theme';
import { Icon, type IconName } from './Icon';

type Msg = { id: number; text: string; icon: IconName };
let push: ((m: Msg) => void) | null = null;
let counter = 0;

/** Show a short confirmation, e.g. toast('Post shared', 'check-circle'). */
export function toast(text: string, icon: IconName = 'check-circle') {
  push?.({ id: ++counter, text, icon });
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<Msg | null>(null);
  const y = useRef(new Animated.Value(-120)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    push = (m) => {
      setMsg(m);
      if (timer.current) clearTimeout(timer.current);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
      timer.current = setTimeout(() => {
        Animated.timing(y, { toValue: -120, duration: 220, useNativeDriver: true }).start();
      }, 2200);
    };
    return () => {
      push = null;
    };
  }, [y]);

  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
      <Icon name={msg.icon} size={18} color={colors.gold} />
      <Text style={styles.text} numberOfLines={2}>{msg.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#3A2214', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, ...shadow(3, '#000'),
  },
  text: { color: colors.white, fontSize: 14, fontWeight: '600', flex: 1 },
});
