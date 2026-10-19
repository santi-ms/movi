import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { brand } from '@/theme';

const tones = {
  black: { bg: '#000000', fg: '#FFFFFF', border: '#000000', width: 1 },
  white: { bg: '#FFFFFF', fg: brand.ink, border: '#DADCE0', width: 1 },
  outline: { bg: 'transparent', fg: brand.ink, border: brand.ink, width: 2 },
} as const;

/** Botón de una forma de ingreso: crece si el texto es grande (nada se corta ni se sale del recuadro). */
export function MethodButton({ label, onPress, testID, tone, icon, disabled }: { label: string; onPress: () => void; testID?: string; tone: keyof typeof tones; icon?: ReactNode; disabled?: boolean }) {
  const c = tones[tone];
  return (
    <PressableScale
      onPress={onPress}
      feedback="press"
      disabled={disabled}
      testID={testID}
      accessibilityLabel={label}
      style={[styles.base, { backgroundColor: c.bg, borderColor: c.border, borderWidth: c.width }]}>
      {icon}
      <Text variant="headline" weight="bold" color={c.fg} align="center" style={styles.label}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 56, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 10 },
  label: { flexShrink: 1 },
});
