import { router } from 'expo-router';
import { MessageCircle, Share2, Siren } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/Avatar';
import { Plate } from '@/components/ui/Plate';
import { Text } from '@/components/ui/Text';
import { useNow } from '@/hooks/useNow';
import { clock, etaMinutes } from '@/lib/format';
import type { Ride } from '@/lib/types';
import { gutter, radius, useTheme } from '@/theme';

import { useCountdown } from './DriverPanel';
import { ActionButton, shareRide } from './parts';

function Progress({ value }: { value: number }) {
  const t = useTheme();
  const p = useSharedValue(value);
  useEffect(() => {
    p.set(withTiming(value, { duration: 1900 }));
  }, [p, value]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(4, p.value * 100)}%` }));
  return (
    <View style={[styles.track, { backgroundColor: t.bgMuted }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[styles.fill, { backgroundColor: t.text }, fill]} />
    </View>
  );
}

export function TripPanel({ ride, receivedAt, unread }: { ride: Ride; receivedAt: number; unread: number }) {
  const d = ride.driver!;
  const now = useNow(1000);
  const left = useCountdown(ride.etaS, receivedAt);
  const arrival = clock(new Date(now + left * 1000));

  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.body}>
      <View style={styles.head} accessibilityLiveRegion="polite">
        <Text variant="overline" color="textTertiary">
          En viaje a {ride.destination.title}
        </Text>
        <View style={styles.etaRow}>
          <Text variant="title1" tabular>
            {arrival}
          </Text>
          <Text variant="headline" color="textSecondary" tabular>
            llegada · {etaMinutes(left)} min
          </Text>
        </View>
      </View>
      <Progress value={ride.progress ?? 0} />
      <View style={styles.driverRow}>
        <Avatar firstName={d.firstName} lastName={d.lastName} size={40} />
        <View style={styles.flex}>
          <Text variant="subhead" weight="bold" numberOfLines={1}>
            {d.firstName} · {d.vehicle.make} {d.vehicle.model}
          </Text>
          <Text variant="caption" weight="medium" color="textSecondary">
            {d.vehicle.color}
          </Text>
        </View>
        <Plate plate={d.vehicle.plate} size="sm" />
      </View>
      <View style={styles.actions}>
        <ActionButton icon={Share2} label="Compartir viaje" onPress={() => shareRide(ride)} />
        <ActionButton icon={MessageCircle} label="Mensaje" badge={unread} onPress={() => router.push({ pathname: '/chat', params: { rideId: ride.id } })} />
        <ActionButton icon={Siren} label="Emergencia" tone="danger" onPress={() => router.push({ pathname: '/safety', params: { rideId: ride.id } })} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 16, paddingTop: 2 },
  flex: { flex: 1 },
  head: { gap: 2 },
  etaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-around' },
});
