import { ChevronsRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { haptic } from '@/lib/haptics';
import { brand, motion, radius, useTheme } from '@/theme';

const KNOB = 54;
const PAD = 4;

/**
 * "Deslizá para finalizar": evita terminar un viaje por un toque sin querer con
 * el celular en el soporte. Con lector de pantalla funciona con doble toque.
 */
export function SlideToConfirm({ label, onConfirm, loading }: { label: string; onConfirm: () => void; loading?: boolean }) {
  const t = useTheme();
  const x = useSharedValue(0);
  const track = useSharedValue(0);
  const [confirming, setConfirming] = useState(false);

  // Si la acción falla (o termina), la perilla vuelve al inicio.
  useEffect(() => {
    if (!loading) x.set(withSpring(0, motion.snappy));
  }, [loading, x]);

  const confirm = () => {
    if (loading) return;
    haptic.success();
    onConfirm();
  };

  const pan = usePanGesture({
    enabled: !loading,
    activeOffsetX: [-6, 6],
    onUpdate: (e) => {
      'worklet';
      x.set(Math.min(track.value, Math.max(0, e.translationX)));
    },
    onDeactivate: () => {
      'worklet';
      if (track.value > 0 && x.value > track.value * 0.82) {
        x.set(withSpring(track.value, motion.snappy));
        scheduleOnRN(confirm);
      } else {
        x.set(withSpring(0, motion.snappy));
      }
    },
  });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const fill = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD * 2 }));
  const text = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, Math.max(1, track.value * 0.6)], [1, 0], 'clamp') }));

  // La vista web de pruebas también permite teclado, con confirmación explícita.
  if (Platform.OS === 'web') return <View style={{ gap: 8 }}>
    <Button title={confirming ? 'Confirmar finalización' : 'Finalizar viaje'} variant="accent" loading={loading} onPress={() => { if (confirming) { setConfirming(false); confirm(); } else setConfirming(true); }} />
    {confirming ? <Button title="Seguir en viaje" variant="ghost" onPress={() => setConfirming(false)} /> : null}
  </View>;

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Deslizá hacia la derecha, o tocá dos veces, para confirmar"
      accessibilityState={{ busy: loading }}
      onAccessibilityTap={confirm}
      onLayout={(e) => track.set(Math.max(0, e.nativeEvent.layout.width - KNOB - PAD * 2))}
      style={[styles.track, { backgroundColor: t.bgSubtle }]}>
      <Animated.View style={[styles.fill, { backgroundColor: brand.yellow }, fill]} />
      <Animated.View style={[styles.label, text]} pointerEvents="none">
        <Text variant="headline" weight="bold">
          {label}
        </Text>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.knob, { backgroundColor: brand.ink }, knob]}>
          {loading ? <ActivityIndicator color={brand.yellow} /> : <ChevronsRight size={26} color={brand.yellow} strokeWidth={2.6} />}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: KNOB + PAD * 2, borderRadius: radius.pill, justifyContent: 'center', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill },
  label: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingLeft: KNOB },
  knob: { position: 'absolute', left: PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, alignItems: 'center', justifyContent: 'center' },
});
