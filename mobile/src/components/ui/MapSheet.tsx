import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { elevation, motion, radius, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  /** Altura visible (alto real menos lo colapsado); la usan el mapa y los botones flotantes. */
  visibleHeight: SharedValue<number>;
  onHeightChange?: (height: number) => void;
  /** Si se puede arrastrar para mostrar solo la parte de arriba. */
  collapsible?: boolean;
  collapsedHeight?: number;
};

const rubber = (overshoot: number) => {
  'worklet';
  return -Math.sqrt(Math.abs(overshoot)) * 4;
};

/**
 * Panel inferior sobre el mapa. Su alto lo define el contenido y cambia con
 * resorte cuando cambia el paso del viaje; opcionalmente se colapsa arrastrando.
 */
export function MapSheet({ children, visibleHeight, onHeightChange, collapsible = false, collapsedHeight = 180 }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const height = useSharedValue(0);
  const offset = useSharedValue(0);
  const start = useSharedValue(0);

  useEffect(() => {
    if (!collapsible) offset.set(withSpring(0, motion.sheet));
  }, [collapsible, offset]);

  const pan = usePanGesture({
    enabled: collapsible,
    activeOffsetY: [-12, 12],
    failOffsetX: [-24, 24],
    onActivate: () => {
      'worklet';
      start.set(offset.value);
    },
    onUpdate: (e) => {
      'worklet';
      const max = Math.max(0, height.value - collapsedHeight);
      const next = start.value + e.translationY;
      offset.set(next < 0 ? rubber(next) : Math.min(next, max + Math.sqrt(Math.max(0, next - max)) * 3));
      visibleHeight.set(height.value - Math.max(0, offset.value));
    },
    onDeactivate: (e) => {
      'worklet';
      const max = Math.max(0, height.value - collapsedHeight);
      const projected = offset.value + e.velocityY * 0.18;
      const target = projected > max / 2 ? max : 0;
      offset.set(withSpring(target, { ...motion.sheet, velocity: e.velocityY }));
      visibleHeight.set(withSpring(height.value - target, motion.sheet));
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    height.set(h);
    const current = offset.get();
    if (!collapsible || current === 0) {
      offset.set(0);
      visibleHeight.set(withSpring(h, motion.sheet));
    } else {
      const next = Math.min(current, Math.max(0, h - collapsedHeight));
      offset.set(next);
      visibleHeight.set(h - next);
    }
    onHeightChange?.(h);
  };

  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        layout={Platform.OS === 'web' ? undefined : LinearTransition.springify().stiffness(220).damping(30).damping(motion.sheet.damping).stiffness(motion.sheet.stiffness)}
        onLayout={onLayout}
        style={[
          styles.sheet,
          { backgroundColor: t.bgElevated, paddingBottom: Math.max(insets.bottom, 12) + 4 },
          elevation(3, t),
          animated,
        ]}>
        <View style={styles.grabberZone} accessibilityElementsHidden>
          <View style={[styles.grabber, { backgroundColor: t.borderStrong }]} />
        </View>
        {children}
        {/* Faldón: tapa el hueco cuando el panel rebota hacia arriba. */}
        <View pointerEvents="none" style={[styles.skirt, { backgroundColor: t.bgElevated }]} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  grabberZone: { alignItems: 'center', paddingTop: 8, paddingBottom: 6 },
  grabber: { width: 38, height: 5, borderRadius: 3 },
  skirt: { position: 'absolute', left: 0, right: 0, top: '100%', height: 240 },
});
