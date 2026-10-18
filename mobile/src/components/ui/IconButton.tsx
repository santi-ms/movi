import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { elevation, useTheme } from '@/theme';

import { Glass } from './Glass';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = {
  icon: LucideIcon;
  onPress?: () => void;
  label: string;
  variant?: 'glass' | 'solid' | 'subtle' | 'plain';
  size?: number;
  badge?: number;
  style?: StyleProp<ViewStyle>;
  color?: string;
};

export function IconButton({ icon: Icon, onPress, label, variant = 'subtle', size = 44, badge, style, color }: Props) {
  const t = useTheme();
  const iconColor = color ?? (variant === 'solid' ? t.onPrimary : t.text);
  const inner = (
    <View style={[styles.center, { width: size, height: size }]}>
      <Icon size={Math.round(size * 0.46)} color={iconColor} strokeWidth={2.2} />
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={6}
      scaleTo={0.92}
      style={[{ width: size, height: size, borderRadius: size / 2 }, style]}>
      {variant === 'glass' ? (
        <Glass interactive style={{ borderRadius: size / 2 }}>
          {inner}
        </Glass>
      ) : (
        <View
          style={[
            { borderRadius: size / 2 },
            variant === 'solid' && { backgroundColor: t.primary },
            variant === 'subtle' && { backgroundColor: t.bgSubtle },
            variant === 'solid' && elevation(2, t),
          ]}>
          {inner}
        </View>
      )}
      {badge ? (
        <View style={[styles.badge, { backgroundColor: t.danger, borderColor: t.bgElevated }]}>
          <Text variant="caption" color="#fff" weight="bold" style={styles.badgeText}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, lineHeight: 14 },
});
