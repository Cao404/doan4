import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../utils/constants';

export function FadeSlideIn({ children, delay = 0, style }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 440, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, translateY]);

  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

export function LivePulseDot({ color = COLORS.success, size = 8 }) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.85, duration: 950, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0, duration: 950, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.85, duration: 0, useNativeDriver: true }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scale, opacity]);

  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: color,
          opacity,
          transform: [{ scale }],
        }}
      />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

export function ParkingPassCard3D({ children, onPress, style }) {
  const pressAnim = useRef(new Animated.Value(0)).current;

  const animateTo = (toValue) => {
    Animated.spring(pressAnim, { toValue, tension: 140, friction: 14, useNativeDriver: true }).start();
  };

  const rotateX = pressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '4deg'] });
  const rotateY = pressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-4deg'] });
  const scale = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.985] });

  const inner = (
    <Animated.View style={[s.passOuter, style, { transform: [{ perspective: 900 }, { rotateX }, { rotateY }, { scale }] }]}>
      <View style={s.passGlow} />
      <View style={s.passInner}>{children}</View>
    </Animated.View>
  );

  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} onPressIn={() => animateTo(1)} onPressOut={() => animateTo(0)}>
      {inner}
    </Pressable>
  );
}

export function BottomDock({ items, activeRoute, navigation, dark = false }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.dockWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={[s.dock, dark && s.dockDark]}>
        {items.map((item) => {
          const active = item.route === activeRoute;
          return (
            <Pressable
              key={item.route}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => !active && navigation.navigate(item.route)}
              style={({ pressed }) => [s.dockItem, active && (dark ? s.dockItemActiveDark : s.dockItemActive), pressed && { opacity: 0.72 }]}
            >
              <Ionicons
                name={active ? item.activeIcon || item.icon : item.icon}
                size={20}
                color={active ? (dark ? '#60a5fa' : COLORS.primary) : dark ? '#94a3b8' : COLORS.muted}
              />
              <Text style={[s.dockLabel, dark && s.dockLabelDark, active && (dark ? s.dockLabelActiveDark : s.dockLabelActive)]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  passOuter: {
    borderRadius: 22,
    padding: 1.5,
    backgroundColor: 'rgba(96, 165, 250, 0.4)',
    shadowColor: '#0b1220',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 6,
  },
  passGlow: {
    position: 'absolute',
    top: -28,
    right: -24,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
  },
  passInner: {
    overflow: 'hidden',
    borderRadius: 20.5,
    padding: 18,
    backgroundColor: COLORS.obsidian,
  },
  dockWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    shadowColor: '#0b1220',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 8,
  },
  dockDark: {
    borderColor: COLORS.obsidianLine,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: 14,
  },
  dockItemActive: {
    backgroundColor: COLORS.primarySoft,
  },
  dockItemActiveDark: {
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
  },
  dockLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.muted,
  },
  dockLabelDark: {
    color: '#94a3b8',
  },
  dockLabelActive: {
    color: COLORS.primary,
  },
  dockLabelActiveDark: {
    color: '#93c5fd',
  },
});
