import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Glass } from '@/components/ui/Glass';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { brand, motion, useTheme } from '@/theme';

const W = 52;
const KNOB = 24;

/** Interruptor "En línea" arriba del mapa: se ve de lejos con el celular en el soporte. */
export function OnlineSwitch({ online, busy, onToggle }: { online: boolean; busy: boolean; onToggle: () => void }) {
  const t = useTheme();
  const v = useSharedValue(online ? 1 : 0);
  useEffect(() => {
    v.set(withSpring(online ? 1 : 0, motion.snappy));
  }, [online, v]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(v.value, [0, 1], [t.bgMuted, t.success]),
  }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * (W - KNOB - 6) }] }));

  return (
    <PressableScale
      onPress={onToggle}
      disabled={busy}
      feedback="select"
      scaleTo={0.95}
      accessibilityRole="switch"
      accessibilityLabel="En línea"
      accessibilityState={{ checked: online, busy }}
      testID="online-switch">
      <Glass interactive style={styles.pill}>
        <Text variant="headline" weight="extrabold" style={styles.label}>
          {online ? 'En línea' : 'Desconectado'}
        </Text>
        <Animated.View style={[styles.track, track]}>
          <Animated.View style={[styles.knob, knob]}>
            {busy ? <ActivityIndicator size="small" color={brand.ink} style={styles.spinner} /> : <View />}
          </Animated.View>
        </Animated.View>
      </Glass>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingLeft: 16, paddingRight: 8, borderRadius: 23 },
  label: { minWidth: 104 },
  track: { width: W, height: KNOB + 6, borderRadius: (KNOB + 6) / 2, justifyContent: 'center', paddingHorizontal: 3 },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  spinner: { transform: [{ scale: 0.7 }] },
});
