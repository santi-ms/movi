import { StyleSheet, View } from 'react-native';

import { font } from '@/theme';

import { Text } from './Text';

/**
 * Patente argentina. Las nuevas (AB 123 CD) llevan la franja azul del Mercosur;
 * las anteriores (ABC 123) son negras con letras blancas.
 */
export function Plate({ plate, size = 'md' }: { plate: string; size?: 'sm' | 'md' }) {
  const mercosur = /^[A-Z]{1,2}\s?\d{3}\s?[A-Z]{2,3}$/i.test(plate.trim());
  const scale = size === 'sm' ? 0.82 : 1;
  if (!mercosur) {
    return (
      <View style={[styles.old, { transform: [{ scale }] }]} accessibilityLabel={`Patente ${plate.split('').join(' ')}`}>
        <Text style={styles.oldText}>{plate}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.plate, { transform: [{ scale }] }]} accessibilityLabel={`Patente ${plate.split('').join(' ')}`}>
      <View style={styles.band}>
        <Text style={styles.bandText}>ARGENTINA</Text>
      </View>
      <Text style={styles.text}>{plate}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#111827',
    overflow: 'hidden',
    alignItems: 'center',
    minWidth: 104,
  },
  band: { alignSelf: 'stretch', backgroundColor: '#1D4ED8', paddingVertical: 1, alignItems: 'center' },
  bandText: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 7, lineHeight: 9, letterSpacing: 1.6 },
  text: { color: '#0B0B0B', fontFamily: font.extrabold, fontSize: 16, lineHeight: 21, letterSpacing: 1.2, paddingHorizontal: 8 },
  old: { backgroundColor: '#111111', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#D1D5DB' },
  oldText: { color: '#FFFFFF', fontFamily: font.extrabold, fontSize: 15, lineHeight: 20, letterSpacing: 1.4 },
});
