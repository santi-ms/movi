import { useQuery } from '@tanstack/react-query';
import { useAudioPlayer } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect } from 'expo-router';
import { LocateFixed, Wallet } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Vibration, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MapRoute, MoviMap } from '@/components/map/MoviMap';
import { DriverCar, PinLabel, StopPin } from '@/components/map/Pins';
import type { MoviMapHandle } from '@/components/map/types';
import { Glass } from '@/components/ui/Glass';
import { IconButton } from '@/components/ui/IconButton';
import { MapSheet } from '@/components/ui/MapSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { config } from '@/config';
import { Feedback } from '@/driver/components/Feedback';
import { isActive, useDeviceLocation, useShift, useShiftActions } from '@/driver/features/shift/hooks';
import { OfferPanel } from '@/driver/features/shift/OfferPanel';
import { OnlineSwitch } from '@/driver/features/shift/OnlineSwitch';
import { panelStyles } from '@/driver/features/shift/parts';
import { CollectPanel, PickupPanel, TripPanel, WaitingPanel } from '@/driver/features/shift/RidePanels';
import { IdlePanel, OfflinePanel } from '@/driver/features/shift/ShiftPanels';
import { api, ApiError } from '@/driver/lib/api';
import { askForPush } from '@/lib/push';
import { etaMinutes, money } from '@/lib/format';
import { decodePolyline, remainingPath, snapToPath } from '@/lib/geo';
import { haptic } from '@/lib/haptics';
import { backgroundSupported, requestBackgroundPermission, setBackgroundTracking, type TrackingResult } from '@/driver/lib/tracking';
import { useChatSeen } from '@/driver/store/chat';
import { usePrefs } from '@/driver/store/prefs';
import { useSession } from '@/driver/store/session';
import { gutter, useTextScale, useTheme } from '@/theme';

type Phase = 'loading' | 'offline' | 'idle' | 'offer' | 'collect' | 'accepted' | 'arrived' | 'in_progress';

const STATUS_LABEL: Partial<Record<Phase, string>> = {
  accepted: 'Yendo a buscar',
  arrived: 'Esperando al pasajero',
  in_progress: 'En viaje',
};

/** Explica por qué pedimos "Permitir siempre" justo antes del aviso del sistema. */
const explainBackground = () =>
  new Promise<void>((resolve) =>
    Alert.alert(
      'Tu ubicación mientras navegás',
      'Cuando abras Waze o Google Maps, MOVI Conductor va a seguir mostrándole tu auto al pasajero. En el próximo aviso elegí “Permitir siempre”.',
      [{ text: 'Entendido', onPress: () => void requestBackgroundPermission().finally(resolve) }],
      { cancelable: false },
    ),
  );

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Con texto grande la barra superior no alcanza: el importe sale de ahí (sigue en el panel "Importe de hoy").
  const textScale = useTextScale();
  const bigText = textScale > 1.15;
  const map = useRef<MoviMapHandle>(null);
  const visibleHeight = useSharedValue(320);
  const [sheetH, setSheetH] = useState(320);
  // Paso en el que el conductor movió el mapa a mano: ahí dejamos de mover la cámara solos.
  const [movedInPhase, setMovedInPhase] = useState<string | null>(null);

  const driver = useSession((s) => s.driver);
  const demo = useSession((s) => Boolean(s.account?.demo));
  const setProfile = useSession((s) => s.setProfile);
  const askedBackground = usePrefs((s) => s.askedBackground);
  const markBackgroundAsked = usePrefs((s) => s.markBackgroundAsked);
  const offerSound = usePrefs((s) => s.offerSound);
  const seen = useChatSeen((s) => s.seen);
  const chime = useAudioPlayer(require('../../../assets/sounds/offer.wav'));

  const loc = useDeviceLocation();
  const shift = useShift(loc.pose);
  const actions = useShiftActions();
  const state = shift.data ?? null;
  const receivedAt = shift.dataUpdatedAt;

  // ---------- Etapa de la jornada ----------
  const [expiredOffer, setExpiredOffer] = useState<string | null>(null);
  const ride = isActive(state?.ride) ? state.ride : null;
  const offer = !ride && state?.offer && state.offer.rideId !== expiredOffer ? state.offer : null;
  const toCollect = !ride && !offer ? (state?.toCollect ?? null) : null;
  const online = state?.online ?? false;
  const phase: Phase = !state ? 'loading' : ride ? (ride.status as Phase) : offer ? 'offer' : toCollect ? 'collect' : online ? 'idle' : 'offline';
  const userMoved = movedInPhase === phase;
  const sharing = online || Boolean(ride);

  const earnings = useQuery({ queryKey: ['driver', 'earnings', 'today'], queryFn: () => api.earnings(), staleTime: 60_000, refetchInterval: 30_000, enabled: Boolean(state) });
  // La propina del pasajero puede llegar después del cobro: se vuelve a pedir al volver a esta pantalla y cada 30 s.
  const refetchEarnings = earnings.refetch;
  useFocusEffect(useCallback(() => { void refetchEarnings(); }, [refetchEarnings]));
  const today = earnings.data ? { total: earnings.data.totals.total, trips: earnings.data.totals.trips } : null;

  const messages = useQuery({
    queryKey: ['driver', 'messages', ride?.id],
    queryFn: () => api.messages(ride!.id),
    enabled: Boolean(ride),
    refetchInterval: 4000,
  });
  const riderMessages = messages.data?.messages.filter((m) => m.sender === 'rider').length ?? 0;
  const unread = ride ? Math.max(0, riderMessages - (seen[ride.id] ?? 0)) : 0;

  // ---------- Cuenta pendiente o suspendida ----------
  useEffect(() => {
    const e = shift.error;
    if (!(e instanceof ApiError)) return;
    if (e.code === 'driver_pending' || e.code === 'driver_suspended' || e.code === 'signup_required') {
      api
        .me()
        .then(({ account, driver: d }) => setProfile(account, d))
        .catch(() => null)
        .finally(() => router.replace(e.code === 'signup_required' ? '/driver/signup' : '/driver/pending'));
    }
  }, [shift.error, setProfile]);

  // ---------- Pedido entrante: sonido y vibración ----------
  const lastOffer = useRef<string | null>(null);
  const announce = useEffectEvent(() => {
    haptic.warning();
    if (Platform.OS === 'android') Vibration.vibrate([0, 350, 150, 350]);
    if (offerSound) {
      chime
        .seekTo(0)
        .then(() => chime.play())
        .catch(() => {});
    }
  });
  useEffect(() => {
    const id = offer?.rideId ?? null;
    if (id && id !== lastOffer.current) announce();
    lastOffer.current = id;
  }, [offer?.rideId]);

  // ---------- Viaje que terminó sin que lo toquemos (el pasajero canceló) ----------
  const lastRide = useRef<string | null>(null);
  useEffect(() => {
    const prev = lastRide.current;
    lastRide.current = ride?.id ?? null;
    if (!prev || ride?.id === prev || state?.toCollect?.id === prev) return;
    api
      .ride(prev)
      .then(({ ride: ended }) => {
        if (ended.status === 'canceled' && ended.canceledBy !== 'driver') {
          haptic.error();
          toast.error('El pasajero canceló el viaje', 'Seguís en línea para recibir otros pedidos.');
        }
      })
      .catch(() => {});
  }, [ride?.id, state?.toCollect?.id]);

  // ---------- Pantalla encendida y ubicación en segundo plano mientras trabaja ----------
  const [tracking, setTracking] = useState<TrackingResult>('off');
  useEffect(() => {
    if (!sharing) return;
    activateKeepAwakeAsync('shift').catch(() => {});
    return () => {
      deactivateKeepAwake('shift').catch(() => {});
    };
  }, [sharing]);
  useEffect(() => {
    let alive = true;
    setBackgroundTracking(sharing).then((r) => alive && setTracking(r));
    return () => {
      alive = false;
    };
  }, [sharing]);

  // ---------- Acciones ----------
  const connect = async () => {
    if (loc.permission !== 'granted') {
      const ok = await loc.request();
      if (!ok) {
        toast.info('Activá la ubicación', 'MOVI Conductor la necesita para ofrecerte viajes cerca.');
        if (Platform.OS !== 'web') void Linking.openSettings().catch(() => {});
        return;
      }
    }
    const at = await loc.current();
    if (!at) {
      toast.error('No encontramos tu ubicación', 'Revisá que el GPS esté prendido y probá de nuevo.');
      return;
    }
    if (backgroundSupported && !askedBackground) {
      markBackgroundAsked();
      await explainBackground();
    }
    actions.online.mutate(at);
    askForPush('driver', api.registerPushDevice);
  };

  const toggle = () => (online ? actions.offline.mutate() : connect());

  const recenter = () => {
    haptic.tap();
    setMovedInPhase(null);
    if (loc.pose) map.current?.centerOn(loc.pose, 16);
  };

  // ---------- Rutas ----------
  const stateLocation = state?.location;
  const me = useMemo(() => loc.pose ?? (stateLocation ? { ...stateLocation } : null), [loc.pose, stateLocation]);
  const offerPolyline = offer?.polyline;
  const approachPolyline = ride?.approachPolyline;
  const ridePolyline = ride?.polyline;
  const offerPath = useMemo(() => (offerPolyline ? decodePolyline(offerPolyline) : []), [offerPolyline]);
  const approachPath = useMemo(() => (approachPolyline ? decodePolyline(approachPolyline) : []), [approachPolyline]);
  const ridePath = useMemo(() => (ridePolyline ? decodePolyline(ridePolyline) : []), [ridePolyline]);
  // El auto se dibuja siempre sobre la calle: el GPS puede caer dentro de una manzana o un edificio.
  const rideStatus = ride?.status;
  const carAt = useMemo(
    () => snapToPath(me, rideStatus === 'in_progress' ? ridePath : rideStatus === 'accepted' ? approachPath : []),
    [me, rideStatus, ridePath, approachPath],
  );

  // ---------- Cámara ----------
  const topInset = insets.top + 64;
  const mapPadding = { top: topInset, right: 0, bottom: sheetH - 16, left: 0 };
  // Las etiquetas ("Retiro · Plaza San Martín") miden hasta ~220 px y van centradas en el punto: sin margen se cortan.
  const fitPadding = { top: 50, right: 104 * textScale, bottom: 36, left: 104 * textScale };
  const frameCamera = useEffectEvent(() => {
    const m = map.current;
    if (!m || userMoved) return;
    const mine = me ? [me] : [];
    if (phase === 'offer' && offer) m.fitTo([...mine, offer.origin, offer.destination, ...offerPath], fitPadding);
    else if (phase === 'accepted' && ride) m.fitTo([...mine, ride.origin], fitPadding);
    else if (phase === 'arrived' && ride) m.centerOn(ride.origin, 16.6);
    else if (phase === 'in_progress' && ride) m.fitTo([...mine, ride.destination], fitPadding);
    else if (me) m.centerOn(me, 15.6);
  });
  const hasMe = Boolean(me);
  useEffect(() => {
    const timer = setTimeout(frameCamera, 120);
    return () => clearTimeout(timer);
  }, [phase, sheetH, hasMe, userMoved, offer?.rideId, ride?.id]);

  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: -visibleHeight.value }] }));

  // ---------- Mapa según la etapa ----------
  const car = <DriverCar pose={carAt} color={driver?.vehicle.colorHex} moto={driver?.rideType === 'moto'} />;
  const mapContent = (() => {
    if (offer) {
      return (
        <>
          {offerPath.length > 1 && <MapRoute points={offerPath} color={t.route} width={5} animateIn />}
          <StopPin coordinate={offer.origin} kind="origin" />
          <StopPin coordinate={offer.destination} kind="destination" />
          <PinLabel coordinate={offer.origin} title={offer.origin.title} detail="Retiro" />
        </>
      );
    }
    if (ride?.status === 'accepted') {
      return (
        <>
          {carAt && approachPath.length > 1 && <MapRoute points={remainingPath(approachPath, carAt)} color={t.route} width={5} />}
          <StopPin coordinate={ride.origin} kind="origin" />
          <PinLabel coordinate={ride.origin} title={ride.rider.firstName} detail={ride.etaS !== null ? `${etaMinutes(ride.etaS)} min` : undefined} />
        </>
      );
    }
    if (ride?.status === 'arrived') {
      return (
        <>
          <StopPin coordinate={ride.origin} kind="origin" />
          <PinLabel coordinate={ride.origin} title={ride.rider.firstName} detail="Acá" />
        </>
      );
    }
    if (ride?.status === 'in_progress') {
      return (
        <>
          {carAt && ridePath.length > 1 && <MapRoute points={remainingPath(ridePath, carAt)} color={t.route} width={5} />}
          <StopPin coordinate={ride.destination} kind="destination" />
          <PinLabel coordinate={ride.destination} title={ride.destination.title} />
        </>
      );
    }
    return null;
  })();

  // ---------- Panel inferior ----------
  const goEarnings = () => router.push('/driver/earnings');
  const panel = (() => {
    switch (phase) {
      case 'loading':
        return (
          <View key="loading" style={panelStyles.body}>
            {shift.error ? <Feedback error={shift.error} retry={() => void shift.refetch()} /> : <>
              <Skeleton width="60%" height={26} />
              <Skeleton width="85%" height={16} />
              <Skeleton height={58} rounded={18} />
            </>}
          </View>
        );
      case 'offer':
        return (
          <OfferPanel
            key={`offer-${offer!.rideId}`}
            offer={offer!}
            receivedAt={receivedAt}
            accepting={actions.accept.isPending}
            rejecting={actions.reject.isPending}
            onAccept={() => actions.accept.mutate(offer!.rideId)}
            onReject={() => actions.reject.mutate(offer!.rideId)}
            onExpire={() => {
              setExpiredOffer(offer!.rideId);
              actions.refresh();
            }}
          />
        );
      case 'accepted':
        return (
          <PickupPanel
            key="pickup"
            ride={ride!}
            unread={unread}
            arriving={actions.arrive.isPending}
            onArrive={() => actions.arrive.mutate(ride!.id)}
            onCancel={() => actions.cancel.mutate({ rideId: ride!.id })}
          />
        );
      case 'arrived':
        return (
          <WaitingPanel
            key="waiting"
            ride={ride!}
            receivedAt={receivedAt}
            unread={unread}
            canceling={actions.cancel.isPending}
            onNoShow={() => actions.cancel.mutate({ rideId: ride!.id, reason: 'El pasajero no se presentó' })}
          />
        );
      case 'in_progress':
        return (
          <TripPanel
            key="trip"
            ride={ride!}
            unread={unread}
            completing={actions.complete.isPending}
            onComplete={() => actions.complete.mutate(ride!.id)}
          />
        );
      case 'collect':
        return (
          <CollectPanel
            key={`collect-${toCollect!.id}`}
            ride={toCollect!}
            collecting={actions.collect.isPending}
            onCollect={() => actions.collect.mutate(toCollect!.id)}
          />
        );
      case 'idle':
        return (
          <IdlePanel
            key="idle"
            onlineSince={state?.onlineSince ?? null}
            today={today}
            backgroundOff={tracking === 'denied'}
            disconnecting={actions.offline.isPending}
            onDisconnect={() => actions.offline.mutate()}
            onEarnings={goEarnings}
          />
        );
      default:
        return (
          <OfflinePanel
            key="offline"
            firstName={driver?.firstName ?? ''}
            today={today}
            locationDenied={loc.permission === 'denied'}
            connecting={actions.online.isPending}
            onConnect={connect}
            onEarnings={goEarnings}
          />
        );
    }
  })();

  const status = STATUS_LABEL[phase];

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <MoviMap
        ref={map}
        initialCenter={me ?? config.fallbackLocation}
        padding={mapPadding}
        showsUserLocation={false}
        onUserPan={() => {
          if (!userMoved) setMovedInPhase(phase);
        }}>
        {mapContent}
        {car}
      </MoviMap>

      {/* Barra superior */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <PressableScale onPress={() => router.push('/driver/account')} accessibilityLabel="Tu cuenta" scaleTo={0.92}>
            <Glass interactive style={styles.avatarBtn}>
              <Text variant="headline" weight="extrabold">
                {(driver?.firstName ?? 'M')[0]}
              </Text>
            </Glass>
          </PressableScale>

          {status ? (
            <Animated.View entering={FadeIn} exiting={FadeOut}>
              <Glass style={styles.statusPill}>
                <View style={[styles.statusDot, { backgroundColor: t.success }]} />
                <Text variant="subhead" weight="bold">
                  {status}
                </Text>
              </Glass>
            </Animated.View>
          ) : (
            <OnlineSwitch online={online} busy={actions.online.isPending || actions.offline.isPending || phase === 'loading'} onToggle={toggle} />
          )}

          {bigText ? null : (
            <PressableScale onPress={goEarnings} accessibilityLabel={today ? `Importe de hoy: ${money(today.total)}` : 'Ver actividad'} scaleTo={0.94}>
              <Glass interactive style={styles.earnPill}>
                <Wallet size={16} color={t.text} strokeWidth={2.3} />
                <Text variant="subhead" weight="extrabold" tabular>
                  {today ? money(today.total) : '$0'}
                </Text>
              </Glass>
            </PressableScale>
          )}
        </View>
        {demo ? (
          <View style={[styles.demoPill, { backgroundColor: t.primary }]} accessibilityLabel="Modo demostración: el pedido y la ubicación son simulados" accessible>
            <Text variant="caption" weight="bold" color="onPrimary">
              DEMO · pedido y ubicación simulados
            </Text>
          </View>
        ) : null}
      </View>

      {/* Centrar en mi auto: flota justo arriba del panel */}
      <Animated.View style={[styles.floating, floating]} pointerEvents="box-none">
        <IconButton icon={LocateFixed} label="Centrar en mi ubicación" variant="glass" onPress={recenter} size={46} />
      </Animated.View>

      <MapSheet visibleHeight={visibleHeight} onHeightChange={setSheetH}>
        {state && shift.error ? <View style={panelStyles.body}><Feedback error={shift.error} retry={() => void shift.refetch()} /><Text variant="footnote" color="textSecondary">Mostrando el último estado recibido. No aceptes pedidos hasta recuperar la conexión.</Text></View> : null}
        {panel}
      </MapSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: gutter - 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  demoPill: { alignSelf: 'center', marginTop: 8, minHeight: 26, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 13 },
  avatarBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 16, borderRadius: 23 },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  earnPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 23 },
  floating: { position: 'absolute', right: gutter - 4, bottom: 14 },
});
