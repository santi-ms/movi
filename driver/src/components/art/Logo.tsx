import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { brand } from '@/theme';

/** Isotipo: una "M" trazada como recorrido que termina en el destino. */
export function LogoMark({ size = 56, background = brand.yellow, ink = brand.ink }: { size?: number; background?: string; ink?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="MOVI">
      <Rect width="64" height="64" rx="18" fill={background} />
      <Path d="M15 45V21.5c0-1.6 2-2.3 3-1l11.2 14.3c1.4 1.8 4.2 1.8 5.6 0L46 20.5c1-1.3 3-.6 3 1V40" stroke={ink} strokeWidth={6.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx="49" cy="46" r="4.4" fill={ink} />
    </Svg>
  );
}

export function Wordmark({ color = brand.ink, size = 34 }: { color?: string; size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="MOVI">
      <Text weight="extrabold" color={color} style={{ fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.05 }}>
        movi
      </Text>
      <View style={[styles.dot, { width: size * 0.22, height: size * 0.22, borderRadius: size, backgroundColor: color, marginBottom: size * 0.16 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  dot: {},
});
