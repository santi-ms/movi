import { StyleSheet, View } from 'react-native';

import { initials } from '@/lib/format';

import { Text } from './Text';

const COLORS = ['#FFC915', '#7DD3FC', '#A7F3D0', '#FDA4AF', '#C4B5FD', '#FDBA74', '#86EFAC', '#F9A8D4'];

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length]!;
}

export function Avatar({
  firstName,
  lastName,
  size = 48,
  ring,
}: {
  firstName?: string | null;
  lastName?: string | null;
  size?: number;
  ring?: string;
}) {
  const bg = colorFor(`${firstName}${lastName}`);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        ring && { borderWidth: 3, borderColor: ring },
      ]}>
      <Text weight="extrabold" color="#14130F" style={{ fontSize: size * 0.38, lineHeight: size * 0.46 }}>
        {initials(firstName, lastName)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } });
