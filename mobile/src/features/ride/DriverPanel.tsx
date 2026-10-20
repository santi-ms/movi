import { router } from 'expo-router';
import { MessageCircle, Share2, Shield, Star, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { Avatar } from '@/components/ui/Avatar';
import { Divider } from '@/components/ui/ListRow';
import { Plate } from '@/components/ui/Plate';
import { Text } from '@/components/ui/Text';
import { useNow } from '@/hooks/useNow';
import { count, etaMinutes, money } from '@/lib/format';
import type { Ride } from '@/lib/types';
import { brand, gutter, radius, useTheme } from '@/theme';

import { ActionButton, paymentInfo, shareRide } from './parts';

/**
 * Cuenta regresiva local entre respuestas del servidor (llegan cada 2 s):
 * descuenta lo que pasó desde que recibimos el último ETA.
 */
export function useCountdown(etaS: number | null, receivedAt: number) {
  const now = useNow(1000);
  if (etaS === null) return 0;
  return Math.max(0, etaS - Math.max(0, now - receivedAt) / 1000);
}

function ArrivedBadge() {
  const t = useTheme();
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withSequence(withTiming(1.25, { duration: 700 }), withTiming(1, { duration: 700 })), -1));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }], opacity: 2 - pulse.value }));
  return (
    <View style={styles.liveDot}>
      <Animated.View style={[styles.liveHalo, { backgroundColor: t.success }, style]} />
      <View style={[styles.liveCore, { backgroundColor: t.success }]} />
    </View>
  );
}

export function DriverPanel({ ride, receivedAt, unread, onCancel }: { ride: Ride; receivedAt: number; unread: number; onCancel: () => void }) {
  const t = useTheme();
  const d = ride.driver!;
  const left = useCountdown(ride.etaS, receivedAt);
  const arrived = ride.status === 'arrived';
  const minutes = etaMinutes(left);
  const narrow = useWindowDimensions().width < 360;

  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={styles.body}>
      <View style={styles.statusRow}>
        <View style={styles.flex} accessibilityLiveRegion="polite">
          {arrived ? (
            <Animated.View key="arrived" entering={FadeIn} style={styles.arrivedRow}>
              <ArrivedBadge />
              <Text variant="title2" color="success">
                Tu conductor llegó
              </Text>
            </Animated.View>
          ) : (
            <Animated.View key="eta" entering={FadeIn}>
              <Text variant="title2" tabular>
                Llega en {minutes} min
              </Text>
            </Animated.View>
          )}
          <Text variant="subhead" color="textSecondary" numberOfLines={1}>
            {arrived ? `Te espera en ${ride.origin.title}` : `${d.firstName} va hacia ${ride.origin.title}`}
          </Text>
        </View>
        {ride.pin ? (
          <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30).delay(200)} style={[styles.pin, { backgroundColor: brand.yellow }]} accessibilityLabel={`PIN de seguridad ${ride.pin.split('').join(' ')}. Decíselo al conductor al subir.`}>
            <Text variant="overline" color={brand.ink} style={styles.pinLabel}>
              PIN
            </Text>
            <Text variant="title3" color={brand.ink} tabular style={styles.pinCode}>
              {ride.pin}
            </Text>
          </Animated.View>
        ) : null}
      </View>

      <Divider />

      <View style={styles.driverRow}>
        <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30).delay(80)}>
          <Avatar firstName={d.firstName} lastName={d.lastName} size={56} />
          <View style={[styles.rating, { backgroundColor: t.bgElevated, borderColor: t.border }]}>
            <Star size={11} color={brand.yellowDeep} fill={brand.yellow} />
            <Text variant="caption" weight="extrabold">
              {d.rating.toFixed(1)}
            </Text>
          </View>
        </Animated.View>
        <View style={styles.flex}>
          <Text variant="headline">
            {d.firstName} {d.lastName[0]}.
          </Text>
          <Text variant="footnote" color="textSecondary" numberOfLines={1}>
            {d.vehicle.make} {d.vehicle.model} · {d.vehicle.color}
          </Text>
          <Text variant="caption" weight="medium" color="textTertiary" numberOfLines={1}>
            {count(d.tripsCount)} viajes en MOVI
          </Text>
        </View>
        <Plate plate={d.vehicle.plate} size={narrow ? 'sm' : 'md'} />
      </View>

      <View style={styles.actions}>
        <ActionButton icon={MessageCircle} label="Mensaje" badge={unread} onPress={() => router.push({ pathname: '/chat', params: { rideId: ride.id } })} />
        <ActionButton icon={Share2} label="Compartir" onPress={() => shareRide(ride)} />
        <ActionButton icon={Shield} label="Seguridad" onPress={() => router.push({ pathname: '/safety', params: { rideId: ride.id } })} />
        <ActionButton icon={X} label="Cancelar" tone="danger" onPress={onCancel} />
      </View>

      <View style={[styles.payRow, { backgroundColor: t.bgSubtle }]}>
        <Text variant="subhead" color="textSecondary" style={styles.flex} numberOfLines={1}>
          {paymentInfo[ride.paymentMethod].label} · {ride.destination.title}
        </Text>
        <Text variant="headline" weight="extrabold" tabular>
          {money(ride.priceEstimate)}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 16, paddingTop: 2 },
  flex: { flex: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  arrivedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  liveDot: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' },
  liveHalo: { position: 'absolute', width: 14, height: 14, borderRadius: 7, opacity: 0.4 },
  liveCore: { width: 9, height: 9, borderRadius: 5 },
  pin: { alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.md },
  pinLabel: { fontSize: 11, lineHeight: 13 },
  pinCode: { letterSpacing: 3 },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rating: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md },
});
