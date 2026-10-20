import { useEffect, useEffectEvent } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useNow } from '@/hooks/useNow';
import { distance, duration, money } from '@/lib/format';
import type { Offer } from '@/driver/lib/types';
import { brand, radius, useTheme } from '@/theme';

import { NoteBubble, PaymentBadge, panelStyles, RatingBadge, Stops } from './parts';

/** Milisegundos que le quedan a la oferta, corrigiendo la diferencia de reloj con el servidor. */
export function offerLeftMs(offer: Offer, receivedAt: number, now: number) {
  const skew = Date.parse(offer.serverTime) - receivedAt;
  return Math.max(0, Date.parse(offer.expiresAt) - (now + skew));
}

type Props = {
  offer: Offer;
  receivedAt: number;
  accepting: boolean;
  rejecting: boolean;
  onAccept: () => void;
  onReject: () => void;
  onExpire: () => void;
};

export function OfferPanel({ offer, receivedAt, accepting, rejecting, onAccept, onReject, onExpire }: Props) {
  const t = useTheme();
  const now = useNow(250);
  const leftMs = offerLeftMs(offer, receivedAt, now);
  const seconds = Math.ceil(leftMs / 1000);
  const urgent = seconds <= 5;

  // La barra del botón se vacía en tiempo real y al llegar a cero la tarjeta se va sola.
  const bar = useSharedValue(1);
  const startCountdown = useEffectEvent(() => {
    const left = offerLeftMs(offer, receivedAt, Date.now());
    bar.set(left / (offer.ttlS * 1000));
    bar.set(withTiming(0, { duration: left, easing: Easing.linear }));
    return left;
  });
  const expire = useEffectEvent(() => onExpire());
  // Solo al llegar un pedido nuevo: las consultas siguientes no reinician la cuenta.
  useEffect(() => {
    const left = startCountdown();
    const timer = setTimeout(() => expire(), left + 300);
    return () => clearTimeout(timer);
  }, [offer.rideId]);
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));

  const busy = accepting || rejecting;

  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={panelStyles.body} accessibilityLiveRegion="assertive">
      <View style={panelStyles.row}>
        <View style={panelStyles.flex}>
          <Text variant="overline" color="textTertiary" accessibilityRole="header">
            Nuevo pedido · {offer.rideTypeName}
          </Text>
          <Text variant="display" tabular accessibilityLabel={`Precio ${money(offer.price)}`}>
            {money(offer.price)}
          </Text>
        </View>
        <Animated.View
          entering={ZoomIn.springify().stiffness(220).damping(30)}
          style={[styles.timer, { borderColor: urgent ? t.danger : t.text }]}
          accessibilityLabel={`Quedan ${seconds} segundos para aceptar`}>
          <Text variant="title2" tabular color={urgent ? 'danger' : 'text'}>
            {seconds}
          </Text>
        </Animated.View>
      </View>

      <View style={styles.badges}>
        <PaymentBadge method={offer.paymentMethod} />
        <RatingBadge value={offer.rider.rating} />
        <View style={[styles.chip, { backgroundColor: t.bgSubtle }]}>
          <Text variant="footnote" weight="bold">
            {offer.rider.firstName}
          </Text>
        </View>
      </View>

      <Stops
        origin={offer.origin}
        destination={offer.destination}
        originDetail={`Retiro a ${distance(offer.pickupDistanceM)} · ${duration(offer.pickupEtaS)}`}
        destinationDetail={`Viaje de ${distance(offer.distanceM)} · ${duration(offer.durationS)}`}
      />

      {offer.note ? <NoteBubble note={offer.note} /> : null}

      <View style={styles.buttons}>
        <PressableScale
          onPress={onReject}
          disabled={busy}
          accessibilityLabel="Rechazar pedido"
          style={[styles.reject, { backgroundColor: t.bgSubtle }]}>
          {rejecting ? (
            <ActivityIndicator color={t.text} />
          ) : (
            <Text variant="headline" weight="bold">
              Rechazar
            </Text>
          )}
        </PressableScale>
        <PressableScale
          onPress={onAccept}
          disabled={busy}
          feedback="press"
          accessibilityLabel={`Aceptar pedido por ${money(offer.price)}`}
          style={[styles.accept, { backgroundColor: brand.yellowSoft }]}
          testID="offer-accept">
          <Animated.View style={[styles.acceptFill, { backgroundColor: brand.yellow }, barStyle]} />
          {accepting ? (
            <ActivityIndicator color={brand.ink} />
          ) : (
            <Text variant="title3" color={brand.ink}>
              Aceptar
            </Text>
          )}
        </PressableScale>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  timer: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  badges: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { height: 28, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  reject: { flex: 1, height: 62, borderRadius: radius.md + 2, alignItems: 'center', justifyContent: 'center' },
  accept: { flex: 2, height: 62, borderRadius: radius.md + 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  acceptFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
});
