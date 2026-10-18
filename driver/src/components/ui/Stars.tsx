import { Star } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { brand, motion, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';

const LABELS = ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'];

function StarButton({ index, value, onChange, size }: { index: number; value: number; onChange: (n: number) => void; size: number }) {
  const t = useTheme();
  const scale = useSharedValue(1);
  const filled = index < value;
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <PressableScale
      feedback="none"
      scaleTo={0.9}
      hitSlop={4}
      accessibilityLabel={`${index + 1} estrellas: ${LABELS[index]}`}
      accessibilityState={{ selected: index + 1 === value }}
      onPress={() => {
        haptic.select();
        scale.set(withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, motion.bouncy)));
        onChange(index + 1);
      }}>
      <Animated.View style={style}>
        <Star size={size} color={filled ? brand.yellowDeep : t.control} fill={filled ? brand.yellow : 'transparent'} strokeWidth={1.8} />
      </Animated.View>
    </PressableScale>
  );
}

export function StarRating({ value, onChange, size = 42 }: { value: number; onChange: (n: number) => void; size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityValue={{ min: 1, max: 5, now: value }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <StarButton key={i} index={i} value={value} onChange={onChange} size={size} />
      ))}
    </View>
  );
}

export const ratingLabel = (n: number) => LABELS[n - 1] ?? '';

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8, justifyContent: 'center' } });
