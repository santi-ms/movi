import type { LucideIcon } from 'lucide-react-native';
import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { radius, type as typeScale, useTheme } from '@/theme';

import { Text } from './Text';

type Props = TextInputProps & {
  label?: string;
  icon?: LucideIcon;
  error?: string | null;
  hint?: string;
  prefix?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({ label, icon: Icon, error, hint, prefix, style, onFocus, onBlur, ref, ...rest }: Props) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const border = useAnimatedStyle(() => ({
    borderColor: withTiming(error ? t.danger : focused ? t.text : 'transparent', { duration: 160 }),
  }));

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="footnote" weight="semibold" color="textSecondary">
          {label}
        </Text>
      ) : null}
      <Animated.View style={[styles.field, { backgroundColor: t.bgSubtle }, border]}>
        {Icon && <Icon size={19} color={t.textSecondary} strokeWidth={2.2} />}
        {prefix ? (
          <Text variant="headline" color="textSecondary" numberOfLines={1} style={{ flexShrink: 0 }}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          ref={ref}
          placeholderTextColor={t.textTertiary}
          selectionColor={t.text}
          cursorColor={t.text}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, typeScale.headline, { color: t.text }, style]}
          {...rest}
        />
      </Animated.View>
      {error ? (
        <Text variant="footnote" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="footnote" color="textTertiary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 14 },
});
