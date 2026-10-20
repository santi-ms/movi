import { Download } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { appVersion } from '@/lib/app-info';
import { refreshAppConfig } from '@/lib/connection';
import { useAppStatus } from '@/store/app-status';
import { brand, gutter, radius, useTheme } from '@/theme';

/**
 * Pantalla que tapa toda la app cuando esta versión ya no se puede usar (la API exige una más nueva). No se puede cerrar: la única
 * salida es actualizar. Se muestra por la configuración pública o porque la API respondió 426.
 */
export function UpdateRequired() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const update = useAppStatus((s) => s.update);
  if (!update) return null;
  const { minVersion, storeUrl } = update;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: t.bg, paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
      accessibilityViewIsModal
      testID="update-required">
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: brand.yellow }]}>
          <Download size={34} color={brand.ink} strokeWidth={2.4} />
        </View>
        <Text variant="title1" align="center" accessibilityRole="header">
          Actualizá MOVI
        </Text>
        <Text variant="callout" color="textSecondary" align="center">
          {minVersion
            ? `Esta versión (${appVersion}) ya no se puede usar. Necesitás la ${minVersion} o una más nueva para seguir pidiendo y conduciendo viajes.`
            : `Esta versión (${appVersion}) ya no se puede usar. Instalá la última para seguir pidiendo y conduciendo viajes.`}
        </Text>
      </View>
      <View style={styles.actions}>
        {storeUrl ? (
          <Button title="Actualizar ahora" icon={Download} onPress={() => void Linking.openURL(storeUrl).catch(() => {})} />
        ) : (
          <Text variant="subhead" color="textSecondary" align="center">
            Buscá MOVI en la App Store (o en TestFlight, si usás la beta) y tocá Actualizar.
          </Text>
        )}
        <Button title="Ya actualicé" variant="secondary" onPress={() => void refreshAppConfig()} />
        <Text variant="caption" color="textTertiary" align="center">
          Si hay un viaje en curso, tus datos y tu viaje están a salvo: no se pierde nada al actualizar.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, paddingHorizontal: gutter, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 8 },
  badge: { width: 76, height: 76, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actions: { gap: 12 },
});
