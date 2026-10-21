import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { gutter, useTheme } from '@/theme';

/**
 * Pantalla de respaldo cuando se rompe el dibujo de una pantalla. Vive fuera de los proveedores del layout raíz
 * (el tema, las áreas seguras): por eso usa solo estilos propios y componentes que no los necesitan.
 */
export function AppCrash({ retry }: { retry: () => void }) {
  const t = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: t.bg }]} accessibilityRole="alert">
      <Text variant="title1" accessibilityRole="header">
        Algo salió mal
      </Text>
      <Text variant="callout" color="textSecondary">
        La app tuvo un problema y ya nos avisamos. Probá de nuevo; si sigue pasando, cerrala y abrila otra vez o escribinos desde Ayuda.
      </Text>
      <Button title="Reintentar" onPress={retry} testID="crash-retry" />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, justifyContent: 'center', gap: 16, paddingHorizontal: gutter, paddingVertical: 60 } });
