import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export function Chip({
  label,
  icon: Icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  onPress?: () => void;
}) {
  const t = useTheme();
  const bg = useAnimatedStyle(() => ({
    backgroundColor: withTiming(selected ? t.primary : t.bgSubtle, { duration: 180 }),
  }));
  const fg = selected ? t.onPrimary : t.text;
  return (
    <PressableScale onPress={onPress} feedback="select" hitSlop={{ top: 4, bottom: 4 }} accessibilityState={{ selected }} accessibilityLabel={label}>
      <Animated.View style={[styles.chip, bg]}>
        {Icon && <Icon size={16} color={fg} strokeWidth={2.3} />}
        <Text variant="subhead" weight="semibold" color={fg}>
          {label}
        </Text>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
});
