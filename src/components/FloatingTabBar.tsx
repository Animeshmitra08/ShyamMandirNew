import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors, shadow } from '../theme';
import { Icon, type IconName } from './Icon';

const META: Record<string, { icon: IconName; active: IconName; label: string }> = {
  index: { icon: 'home-variant-outline', active: 'home-variant', label: 'Home' },
  seva: { icon: 'hand-heart-outline', active: 'hand-heart', label: 'Seva' },
  events: { icon: 'calendar-star', active: 'calendar-star', label: 'Events' },
  committee: { icon: 'account-group-outline', active: 'account-group', label: 'Committee' },
  profile: { icon: 'account-outline', active: 'account', label: 'Profile' },
};

const PAD = 8;
const PILL_W = 58;

export const TAB_BAR_SPACE = 112;

export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const [width, setWidth] = useState(0);
  const pos = useRef(new Animated.Value(state.index)).current;
  const n = state.routes.length;

  useEffect(() => {
    Animated.spring(pos, { toValue: state.index, useNativeDriver: true, speed: 16, bounciness: 7 }).start();
  }, [state.index, pos]);

  const slot = (width - PAD * 2) / n;
  const translateX = pos.interpolate({
    inputRange: [0, Math.max(1, n - 1)],
    outputRange: [PAD + (slot - PILL_W) / 2, PAD + slot * Math.max(1, n - 1) + (slot - PILL_W) / 2],
  });

  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) + 6 }]}>
      <View style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.View style={[styles.pill, { transform: [{ translateX }] }]} /> : null}
        {state.routes.map((route, i) => {
          const focused = i === state.index;
          const meta = META[route.name] ?? { icon: 'circle-outline', active: 'circle', label: route.name };
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              Haptics.selectionAsync().catch(() => {});
              navigateToTab(route.key);
            }
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.item}
              accessibilityRole="tab"
              accessibilityLabel={meta.label}
              accessibilityState={{ selected: focused }}
            >
              <Icon name={focused ? meta.active : meta.icon} size={24} color={focused ? colors.white : colors.inkSoft} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22 },
  bar: {
    flexDirection: 'row', height: 64, borderRadius: 32, backgroundColor: 'rgba(255,253,250,0.98)', paddingHorizontal: PAD,
    alignItems: 'center', borderWidth: 1, borderColor: '#F3E4D4', ...shadow(3),
  },
  pill: { position: 'absolute', left: 0, top: 10, width: PILL_W, height: 44, borderRadius: 22, backgroundColor: colors.saffron },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
});
