import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { brand } from '@/theme';

import { TopDownCar } from './Vehicles';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const W = 300;
const H = 230;
// Recorrido en cuadras, como en una ciudad chica.
const ROUTE = [
  { x: 52, y: 196 },
  { x: 52, y: 128 },
  { x: 140, y: 128 },
  { x: 140, y: 70 },
  { x: 236, y: 70 },
  { x: 236, y: 36 },
];
const SEGMENTS = ROUTE.slice(1).map((p, i) => Math.hypot(p.x - ROUTE[i]!.x, p.y - ROUTE[i]!.y));
const TOTAL = SEGMENTS.reduce((a, b) => a + b, 0);
const D = ROUTE.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');

const STREETS_H = [36, 70, 128, 196];
const STREETS_V = [52, 140, 236];

/** Mini mapa en perspectiva: la ruta se dibuja y un auto la recorre en bucle. */
export function WelcomeMap({ maxHeight = H + 30 }: { maxHeight?: number }) {
  const draw = useSharedValue(0);
  const ride = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    draw.set(withDelay(350, withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) })));
    ride.set(withDelay(
      1500,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
          withDelay(700, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    ));
    pulse.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1));
  }, [draw, ride, pulse]);

  const routeProps = useAnimatedProps(() => ({ strokeDashoffset: TOTAL * (1 - draw.value) }));

  const car = useAnimatedStyle(() => {
    let target = TOTAL * ride.value;
    let x = ROUTE[0]!.x;
    let y = ROUTE[0]!.y;
    let angle = 0;
    for (let i = 0; i < SEGMENTS.length; i++) {
      const len = SEGMENTS[i]!;
      const a = ROUTE[i]!;
      const b = ROUTE[i + 1]!;
      angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
      if (target <= len) {
        const f = target / len;
        x = a.x + (b.x - a.x) * f;
        y = a.y + (b.y - a.y) * f;
        break;
      }
      target -= len;
      x = b.x;
      y = b.y;
    }
    return {
      opacity: draw.value > 0.95 ? 1 : 0,
      transform: [{ translateX: x - 14 }, { translateY: y - 14 }, { rotate: `${angle}deg` }],
    };
  });

  const halo = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 0.6 + pulse.value * 1.6 }],
  }));

  return (
    <View style={[styles.stage, { transform: [{ scale: Math.min(1, maxHeight / (H + 30)) }] }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.tilt}>
        <Svg width={W} height={H}>
          <Rect width={W} height={H} rx={28} fill="#FFF8DC" />
          <Rect x={150} y={84} width={78} height={36} rx={8} fill="#D9EDC9" />
          <Rect x={64} y={140} width={68} height={48} rx={8} fill="#F4E7B5" />
          {STREETS_H.map((y) => (
            <Rect key={`h${y}`} x={14} y={y - 7} width={W - 28} height={14} rx={7} fill="#FFFFFF" />
          ))}
          {STREETS_V.map((x) => (
            <Rect key={`v${x}`} x={x - 7} y={14} width={14} height={H - 28} rx={7} fill="#FFFFFF" />
          ))}
          <Path d={D} stroke={brand.ink} strokeOpacity={0.12} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <AnimatedPath
            d={D}
            stroke={brand.ink}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={`${TOTAL} ${TOTAL}`}
            animatedProps={routeProps}
          />
          <Circle cx={ROUTE[0]!.x} cy={ROUTE[0]!.y} r={9} fill={brand.ink} />
          <Circle cx={ROUTE[0]!.x} cy={ROUTE[0]!.y} r={3.5} fill="#fff" />
          <Rect x={ROUTE[5]!.x - 9} y={ROUTE[5]!.y - 9} width={18} height={18} rx={4} fill={brand.ink} />
          <Rect x={ROUTE[5]!.x - 3.5} y={ROUTE[5]!.y - 3.5} width={7} height={7} rx={1.5} fill="#fff" />
        </Svg>
        <Animated.View style={[styles.halo, { left: ROUTE[5]!.x - 22, top: ROUTE[5]!.y - 22 }, halo]} />
        <Animated.View style={[styles.car, car]}>
          <TopDownCar size={28} color="#FFFFFF" />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center', height: H + 30 },
  tilt: {
    width: W,
    height: H,
    transform: [{ perspective: 900 }, { rotateX: '32deg' }, { rotateZ: '-10deg' }],
    shadowColor: '#5C4500',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 22 },
  },
  car: { position: 'absolute', left: 0, top: 0, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: brand.ink },
});
