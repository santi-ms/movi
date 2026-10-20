import { useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { probeConnection } from '@/lib/connection';
import { useAppStatus } from '@/store/app-status';
import { elevation, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** Aviso chico arriba cuando no hay conexión con MOVI. Se va solo cuando vuelve (se reintenta cada pocos segundos) o al tocarlo. */
export function ConnectionBanner() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const offline = useAppStatus((s) => s.offline);
  if (!offline) return null;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer, { paddingTop: insets.top + 6 }]}>
      <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(180)}>
        <PressableScale
          onPress={() => void probeConnection(queryClient)}
          feedback="none"
          accessibilityRole="alert"
          accessibilityLabel="Sin conexión. Reintentando. Tocá para reintentar ahora."
          testID="connection-banner">
          <View style={[styles.pill, { backgroundColor: t.bgElevated, borderColor: t.border }, elevation(2, t)]}>
            <WifiOff size={16} color={t.danger} strokeWidth={2.4} />
            <Text variant="subhead" weight="semibold">
              Sin conexión · reintentando
            </Text>
          </View>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { alignItems: 'center', zIndex: 50 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
});
