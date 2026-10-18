import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { brand, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** `ink` e `inkGhost` no cambian con el modo oscuro (para fondos amarillos de marca). */
type Variant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger' | 'outline' | 'ink' | 'inkGhost';
type Size = 'lg' | 'md' | 'sm';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  trailing?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
};

const heights: Record<Size, number> = { lg: 58, md: 48, sm: 38 };

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  trailing,
  loading,
  disabled,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const t = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary },
    secondary: { bg: t.bgSubtle, fg: t.text },
    accent: { bg: t.accent, fg: t.onAccent },
    ghost: { bg: 'transparent', fg: t.text },
    danger: { bg: t.dangerSoft, fg: t.danger },
    outline: { bg: 'transparent', fg: t.text, border: t.borderStrong },
    ink: { bg: brand.ink, fg: '#FFFFFF' },
    inkGhost: { bg: 'transparent', fg: brand.ink },
  };
  const c = palette[variant];
  const textVariant = size === 'sm' ? 'subhead' : size === 'md' ? 'callout' : 'headline';

  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      hitSlop={size === 'sm' ? { top: 4, bottom: 4 } : undefined}
      feedback={variant === 'primary' || variant === 'accent' || variant === 'ink' ? 'press' : 'tap'}
      accessibilityLabel={trailing ? `${title}, ${trailing}` : title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.base,
        {
          height: heights[size],
          backgroundColor: c.bg,
          borderRadius: size === 'sm' ? radius.pill : radius.md + 2,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          borderWidth: c.border ? 1.5 : 0,
          borderColor: c.border,
        },
        style,
      ]}>
      {loading ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)}>
          <ActivityIndicator color={c.fg} />
        </Animated.View>
      ) : (
        <View style={styles.row}>
          {Icon && <Icon size={size === 'sm' ? 16 : 20} color={c.fg} strokeWidth={2.3} />}
          <Text variant={textVariant} weight="bold" color={c.fg} numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {trailing && (
            <Text variant={textVariant} weight="extrabold" color={c.fg} tabular style={styles.trailing}>
              {trailing}
            </Text>
          )}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', justifyContent: 'center' },
  title: { flexShrink: 1 },
  trailing: { marginLeft: 'auto', opacity: 0.95 },
});
