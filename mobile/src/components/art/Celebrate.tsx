import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { brand } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const COLORS = [brand.yellow, '#0E0F13', '#3DD27A', '#6E9BFF', '#FF6369', brand.yellowDeep];
const PIECES = Array.from({ length: 18 }, (_, i) => ({
  angle: (i / 18) * Math.PI * 2 + (i % 3) * 0.2,
  dist: 70 + (i % 5) * 16,
  color: COLORS[i % COLORS.length]!,
  rotate: (i * 47) % 360,
  w: i % 2 ? 8 : 6,
  h: i % 2 ? 4 : 9,
}));

function Piece({ p, progress }: { p: (typeof PIECES)[number]; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const v = progress.value;
    return {
      opacity: v < 0.05 ? 0 : 1 - Math.max(0, v - 0.6) / 0.4,
      transform: [
        { translateX: Math.cos(p.angle) * p.dist * v },
        { translateY: Math.sin(p.angle) * p.dist * v + v * v * 40 },
        { rotate: `${p.rotate + v * 220}deg` },
      ],
    };
  });
  return <Animated.View style={[styles.piece, { width: p.w, height: p.h, backgroundColor: p.color }, style]} />;
}

/** Check que se dibuja + confeti: el momento "¡llegaste!". */
export function Celebrate({ size = 108 }: { size?: number }) {
  const ring = useSharedValue(0);
  const check = useSharedValue(0);
  const pop = useSharedValue(0.6);
  const burst = useSharedValue(0);
  const r = 46;
  const circumference = 2 * Math.PI * r;

  useEffect(() => {
    ring.set(withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    check.set(withDelay(380, withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) })));
    pop.set(withSpring(1, { damping: 14, stiffness: 180 }));
    burst.set(withDelay(420, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) })));
  }, [ring, check, pop, burst]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - ring.value) }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: 60 * (1 - check.value) }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={[styles.wrap, { width: size * 2.2, height: size * 1.9 }]} accessibilityElementsHidden>
      {PIECES.map((p, i) => (
        <Piece key={i} p={p} progress={burst} />
      ))}
      <Animated.View style={popStyle}>
        <Svg width={size} height={size} viewBox="0 0 108 108">
          <Circle cx="54" cy="54" r="50" fill={brand.yellow} />
          <G transform="rotate(-90 54 54)">
            <AnimatedCircle
              cx="54"
              cy="54"
              r={r}
              stroke={brand.ink}
              strokeWidth={5}
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeLinecap="round"
              animatedProps={ringProps}
            />
          </G>
          <AnimatedPath
            d="M34 55 l13 13 l27 -28"
            stroke={brand.ink}
            strokeWidth={8}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray="60 60"
            animatedProps={checkProps}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', borderRadius: 2 },
});
