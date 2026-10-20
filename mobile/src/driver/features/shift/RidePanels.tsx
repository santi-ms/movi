import { router } from 'expo-router';
import { Banknote, KeyRound, MessageCircle, Phone, Siren, UserX, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/ListRow';
import { Text } from '@/components/ui/Text';
import { config } from '@/config';
import { useNow } from '@/hooks/useNow';
import { clock, distance, etaMinutes, money } from '@/lib/format';
import { call } from '@/driver/lib/navigation';
import type { DriverRide } from '@/driver/lib/types';
import { confirmAction } from '@/lib/confirm';
import { font, radius, useTheme } from '@/theme';

import { ActionButton, Actions, NavButtons, NoteBubble, PaymentBadge, panelStyles, RatingBadge } from './parts';
import { SlideToConfirm } from './SlideToConfirm';

/** Espera mínima en la puerta antes de poder cancelar porque el pasajero no vino. */
const NO_SHOW_AFTER_S = 120;

function RiderRow({ ride }: { ride: DriverRide }) {
  return (
    <View style={panelStyles.row}>
      <Avatar firstName={ride.rider.firstName} lastName={ride.rider.lastInitial} size={44} />
      <View style={panelStyles.flex}>
        <Text variant="headline" numberOfLines={1}>
          {ride.rider.firstName} {ride.rider.lastInitial}
        </Text>
        <Text variant="footnote" color="textSecondary" numberOfLines={1}>
          {ride.rideTypeName} · {money(ride.price)}
        </Text>
      </View>
      <RatingBadge value={ride.rider.rating} />
    </View>
  );
}

const openChat = (ride: DriverRide) => router.push({ pathname: '/driver/chat', params: { rideId: ride.id } });

const confirmCancel = (title: string, message: string, onConfirm: () => void) =>
  confirmAction({ title, message, confirmLabel: 'Cancelar viaje', cancelLabel: 'Volver', onConfirm });

// ---------- Yendo a buscar al pasajero ----------

export function PickupPanel({
  ride,
  unread,
  arriving,
  onArrive,
  onCancel,
}: {
  ride: DriverRide;
  unread: number;
  arriving: boolean;
  onArrive: () => void;
  onCancel: () => void;
}) {
  const left = ride.approachDistanceM !== null ? ride.approachDistanceM * (1 - (ride.progress ?? 0)) : null;
  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={panelStyles.body}>
      <View style={panelStyles.head} accessibilityLiveRegion="polite">
        <Text variant="overline" color="textTertiary">
          Andá a buscar a {ride.rider.firstName}
        </Text>
        <Text variant="title2" numberOfLines={1}>
          {ride.origin.title}
        </Text>
        <Text variant="subhead" color="textSecondary" numberOfLines={1} tabular>
          {ride.etaS !== null ? `Llegás en ${etaMinutes(ride.etaS)} min` : 'Calculando…'}
          {left !== null ? ` · ${distance(left)}` : ''}
          {ride.origin.address ? ` · ${ride.origin.address}` : ''}
        </Text>
      </View>

      {ride.note ? <NoteBubble note={ride.note} /> : null}

      <NavButtons to={ride.origin} label="Ir a buscar al pasajero" />

      <Divider />
      <RiderRow ride={ride} />

      <Actions>
        {ride.rider.phone ? <ActionButton icon={Phone} label="Llamar" onPress={() => call(ride.rider.phone!)} /> : null}
        <ActionButton icon={MessageCircle} label="Mensaje" badge={unread} onPress={() => openChat(ride)} />
        <ActionButton
          icon={X}
          label="Cancelar"
          tone="danger"
          onPress={() => confirmCancel('¿Cancelar el viaje?', `${ride.rider.firstName} va a tener que pedir otro auto.`, onCancel)}
        />
      </Actions>

      <Button title="Llegué" variant="accent" onPress={onArrive} loading={arriving} testID="ride-arrive" />
    </Animated.View>
  );
}

// ---------- Esperando en la puerta ----------

export function WaitingPanel({
  ride,
  receivedAt,
  unread,
  canceling,
  onNoShow,
}: {
  ride: DriverRide;
  receivedAt: number;
  unread: number;
  canceling: boolean;
  onNoShow: () => void;
}) {
  const now = useNow(1000);
  const skew = Date.parse(ride.serverTime) - receivedAt;
  const waited = ride.arrivedAt ? Math.max(0, Math.floor((now + skew - Date.parse(ride.arrivedAt)) / 1000)) : 0;
  const noShowIn = Math.max(0, NO_SHOW_AFTER_S - waited);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={panelStyles.body}>
      <View style={panelStyles.row}>
        <View style={panelStyles.flex}>
          <Text variant="overline" color="textTertiary">
            Esperando · {mmss(waited)}
          </Text>
          <Text variant="title2" numberOfLines={1}>
            {ride.rider.firstName} ya sabe que llegaste
          </Text>
          <Text variant="subhead" color="textSecondary">
            Pedile el PIN de 4 números que ve en su app.
          </Text>
        </View>
      </View>

      {ride.note ? <NoteBubble note={ride.note} /> : null}

      <Button
        title="Ingresar PIN"
        icon={KeyRound}
        variant="accent"
        onPress={() => router.push({ pathname: '/driver/pin', params: { rideId: ride.id } })}
        testID="ride-pin"
      />

      <Divider />
      <RiderRow ride={ride} />

      <Actions>
        {ride.rider.phone ? <ActionButton icon={Phone} label="Llamar" onPress={() => call(ride.rider.phone!)} /> : null}
        <ActionButton icon={MessageCircle} label="Mensaje" badge={unread} onPress={() => openChat(ride)} />
        <ActionButton
          icon={UserX}
          label={noShowIn > 0 ? `No vino ${mmss(noShowIn)}` : 'No vino'}
          tone="danger"
          disabled={noShowIn > 0 || canceling}
          onPress={() =>
            confirmCancel('¿El pasajero no vino?', 'Vamos a cancelar el viaje y vas a volver a recibir pedidos.', onNoShow)
          }
        />
      </Actions>
    </Animated.View>
  );
}

// ---------- En viaje ----------

function Progress({ value }: { value: number }) {
  const t = useTheme();
  const p = useSharedValue(value);
  useEffect(() => {
    p.set(withTiming(value, { duration: 2500 }));
  }, [p, value]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(3, p.value * 100)}%` }));
  return (
    <View
      style={[styles.track, { backgroundColor: t.bgMuted }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <Animated.View style={[styles.fill, { backgroundColor: t.text }, fill]} />
    </View>
  );
}

export function TripPanel({
  ride,
  unread,
  completing,
  onComplete,
}: {
  ride: DriverRide;
  unread: number;
  completing: boolean;
  onComplete: () => void;
}) {
  const now = useNow(15_000);
  const eta = ride.etaS ?? ride.durationS;

  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={panelStyles.body}>
      <View style={panelStyles.head} accessibilityLiveRegion="polite">
        <Text variant="overline" color="textTertiary" numberOfLines={1}>
          En viaje a {ride.destination.title}
        </Text>
        <View style={styles.etaRow}>
          <Text variant="title1" tabular>
            {clock(new Date(now + eta * 1000))}
          </Text>
          <Text variant="headline" color="textSecondary" tabular>
            llegada · {etaMinutes(eta)} min
          </Text>
        </View>
      </View>
      <Progress value={ride.progress ?? 0} />

      <NavButtons to={ride.destination} label="Ir al destino" />

      <View style={panelStyles.row}>
        <Avatar firstName={ride.rider.firstName} lastName={ride.rider.lastInitial} size={40} />
        <View style={panelStyles.flex}>
          <Text variant="subhead" weight="bold" numberOfLines={1}>
            {ride.rider.firstName} · {money(ride.price)}
          </Text>
          <Text variant="caption" weight="medium" color="textSecondary" numberOfLines={1}>
            {ride.destination.address ?? ride.destination.title}
          </Text>
        </View>
        <PaymentBadge method={ride.paymentMethod} />
      </View>

      <Actions>
        <ActionButton icon={MessageCircle} label="Mensaje" badge={unread} onPress={() => openChat(ride)} />
        <ActionButton icon={Siren} label="Emergencia" tone="danger" onPress={() => call(config.emergencyNumber)} />
      </Actions>

      <SlideToConfirm label="Deslizá para finalizar" onConfirm={onComplete} loading={completing} />
    </Animated.View>
  );
}

// ---------- Cobro en efectivo ----------

export function CollectPanel({ ride, collecting, onCollect }: { ride: DriverRide; collecting: boolean; onCollect: () => void }) {
  const t = useTheme();
  const [confirming, setConfirming] = useState(false);
  return (
    <Animated.View entering={FadeInDown.springify().stiffness(220).damping(30)} style={panelStyles.body} accessibilityLiveRegion="polite">
      <View style={styles.collectHead}>
        <Animated.View entering={ZoomIn.springify().stiffness(220).damping(30)} style={[styles.cashIcon, { backgroundColor: t.successSoft }]}>
          <Banknote size={30} color={t.success} strokeWidth={2.2} />
        </Animated.View>
        <Text variant="overline" color="textTertiary">
          Viaje terminado · {ride.destination.title}
        </Text>
        <Text variant="title3" align="center">
          Cobrale a {ride.rider.firstName} en efectivo
        </Text>
        <Text style={styles.amount} tabular accessibilityLabel={`Monto a cobrar ${money(ride.price + ride.tip)}`}>
          {money(ride.price + ride.tip)}
        </Text>
        <Text variant="footnote" color="textSecondary" align="center">
          Tarifa {money(ride.price)}{ride.tip > 0 ? ` + propina registrada ${money(ride.tip)}` : ''}. Confirmá solo cuando recibiste el efectivo.
        </Text>
      </View>
      <Button title={confirming ? 'Confirmar efectivo recibido' : 'Ya cobré'} variant="accent" onPress={() => confirming ? onCollect() : setConfirming(true)} loading={collecting} testID="ride-collect" />
      {confirming ? <Button title="Todavía no recibí el efectivo" variant="ghost" disabled={collecting} onPress={() => setConfirming(false)} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  etaRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
  collectHead: { alignItems: 'center', gap: 6, paddingTop: 4 },
  cashIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  amount: { fontFamily: font.extrabold, fontSize: 52, lineHeight: 60, letterSpacing: -1.5 },
});
