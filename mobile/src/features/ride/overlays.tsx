import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { brand, motion, useTheme } from '@/theme';

function RadarRing({ delay }: { delay: number }) {
  const t = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) }), -1)));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 0.38 * (1 - p.value), transform: [{ scale: 0.15 + p.value * 1.0 }] }));
  return <Animated.View style={[styles.ring, { backgroundColor: t.text }, style]} />;
}

/**
 * Radar de búsqueda dibujado sobre el mapa (no como marcador): corre en el hilo
 * de UI a 60/120 fps. Se ubica en el centro del área visible del mapa.
 */
export function Radar({ centerY }: { centerY: number }) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(400)} exiting={FadeOut.duration(250)} pointerEvents="none" style={[styles.radar, { top: centerY - 160 }]}>
      <RadarRing delay={0} />
      <RadarRing delay={800} />
      <RadarRing delay={1600} />
      <View style={[styles.core, { backgroundColor: t.primary, borderColor: '#fff' }]}>
        <View style={[styles.coreDot, { backgroundColor: t.onPrimary }]} />
      </View>
    </Animated.View>
  );
}

/** Pin central del modo "elegir en el mapa": se levanta mientras movés el mapa. */
export function CenterPin({ centerY, lifted }: { centerY: number; lifted: boolean }) {
  const t = useTheme();
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.set(withSpring(lifted ? 1 : 0, motion.bouncy));
  }, [lifted, lift]);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * 14 }] }));
  const shadow = useAnimatedStyle(() => ({ transform: [{ scale: 1 - lift.value * 0.35 }], opacity: 0.35 - lift.value * 0.15 }));

  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} pointerEvents="none" style={[styles.pinWrap, { top: centerY - 56 }]}>
      <Animated.View style={[styles.pinBody, pin]}>
        <View style={[styles.pinHead, { backgroundColor: t.primary }]}>
          <View style={[styles.pinHole, { backgroundColor: brand.yellow }]} />
        </View>
        <View style={[styles.pinStem, { backgroundColor: t.primary }]} />
      </Animated.View>
      <Animated.View style={[styles.pinShadow, shadow]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  radar: { position: 'absolute', left: 0, right: 0, height: 320, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 320, height: 320, borderRadius: 160 },
  core: { width: 26, height: 26, borderRadius: 13, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  coreDot: { width: 7, height: 7, borderRadius: 4 },
  pinWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', height: 64 },
  pinBody: { alignItems: 'center' },
  pinHead: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pinHole: { width: 12, height: 12, borderRadius: 6 },
  pinStem: { width: 4, height: 18, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, marginTop: -2 },
  pinShadow: { width: 14, height: 5, borderRadius: 3, backgroundColor: '#000', marginTop: 1 },
});
