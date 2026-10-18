import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { money } from '@/lib/format';
import type { Ride } from '@/lib/types';
import { gutter, radius, useTheme } from '@/theme';

import { paymentInfo, StopsSummary } from './parts';

function Indeterminate() {
  const t = useTheme();
  const x = useSharedValue(0);
  const [width, setWidth] = useState(300);
  useEffect(() => {
    x.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) }), -1));
  }, [x]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: -width * 0.4 + x.value * width * 1.4 }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.track, { backgroundColor: t.bgMuted }]}>
      <Animated.View style={[styles.bar, { width: width * 0.4, backgroundColor: t.text }, bar]} />
    </View>
  );
}

export function SearchingPanel({ ride, onCancel, canceling }: { ride: Ride; onCancel: () => void; canceling: boolean }) {
  const [tip, setTip] = useState(0);
  const tips = [
    `Avisando a los ${ride.rideTypeName.toLowerCase() === 'moto' ? 'motoqueros' : 'conductores'} más cercanos`,
    `Tu precio quedó fijo: ${money(ride.priceEstimate)}`,
    'Suele tardar menos de un minuto',
    `Vas a pagar en ${paymentInfo[ride.paymentMethod].label.toLowerCase()}`,
  ];

  useEffect(() => {
    const id = setInterval(() => setTip((n) => n + 1), 2600);
    return () => clearInterval(id);
  }, []);

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.body}>
      <View style={styles.head} accessibilityLiveRegion="polite">
        <Text variant="title2" accessibilityRole="header">
          Buscando tu conductor
        </Text>
        <View style={styles.tipBox}>
          <Animated.View key={tip} entering={FadeInUp.duration(300)} exiting={FadeOutUp.duration(200)}>
            <Text variant="subhead" color="textSecondary">
              {tips[tip % tips.length]}
            </Text>
          </Animated.View>
        </View>
      </View>
      <Indeterminate />
      <StopsSummary origin={ride.origin} destination={ride.destination} compact />
      <Button title="Cancelar pedido" variant="secondary" onPress={onCancel} loading={canceling} testID="searching-cancel" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 18, paddingTop: 4 },
  head: { gap: 4 },
  tipBox: { height: 22, overflow: 'hidden' },
  track: { height: 5, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 5, borderRadius: radius.pill },
});
