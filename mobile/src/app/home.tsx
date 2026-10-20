import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { History, LocateFixed, Menu, Shield } from 'lucide-react-native';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MapRoute, MoviMap } from '@/components/map/MoviMap';
import { DriverCar, NearbyCars, PinLabel, StopPin } from '@/components/map/Pins';
import type { MoviMapHandle } from '@/components/map/types';
import { Glass } from '@/components/ui/Glass';
import { IconButton } from '@/components/ui/IconButton';
import { MapSheet } from '@/components/ui/MapSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Toast';
import { DriverPanel } from '@/features/ride/DriverPanel';
import { ACTIVE, useCurrentLocation, useLiveRide, useOrigin } from '@/features/ride/hooks';
import { HomePanel } from '@/features/ride/HomePanel';
import { OptionsPanel } from '@/features/ride/OptionsPanel';
import { CenterPin, Radar } from '@/features/ride/overlays';
import { PickPanel } from '@/features/ride/PickPanel';
import { SearchingPanel } from '@/features/ride/SearchingPanel';
import { TripPanel } from '@/features/ride/TripPanel';
import { api, ApiError } from '@/lib/api';
import { askForPush } from '@/lib/push';
import { etaMinutes } from '@/lib/format';
import { decodePolyline, remainingPath, snapToPath } from '@/lib/geo';
import { haptic } from '@/lib/haptics';
import type { LatLng, Ride, RideStatus } from '@/lib/types';
import { useChatSeen } from '@/store/chat';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useTrip } from '@/store/trip';
import { gutter, useTheme } from '@/theme';

type Phase = 'idle' | 'options' | 'pick' | RideStatus;

const round = (n: number) => Math.round(n * 200) / 200;

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const queryClient = useQueryClient();
  const map = useRef<MoviMapHandle>(null);
  const visibleHeight = useSharedValue(320);
  const [sheetH, setSheetH] = useState(320);
  // Paso en el que el usuario movió el mapa a mano: ahí dejamos de mover la cámara solos.
  const [movedInPhase, setMovedInPhase] = useState<string | null>(null);

  const token = useSession((s) => s.token);
  const user = useSession((s) => s.user);
  const paymentMethod = usePrefs((s) => s.paymentMethod);
  const recents = usePrefs((s) => s.recents);
  const addRecent = usePrefs((s) => s.addRecent);
  const trip = useTrip();
  const seen = useChatSeen((s) => s.seen);

  const loc = useCurrentLocation();
  const origin = useOrigin(loc.coords);

  // Si el mapa se abre sin que se haya decidido el permiso (por ejemplo, al volver del modo conductor, que no pasa por
  // "Activá tu ubicación"), se pide acá una sola vez. En la web lo decide el navegador cuando hace falta.
  const askedLocation = usePrefs((s) => s.askedLocation);
  const markLocationAsked = usePrefs((s) => s.markLocationAsked);
  const askLocationOnce = useEffectEvent(async () => {
    markLocationAsked();
    await Location.requestForegroundPermissionsAsync().catch(() => null);
    loc.refresh();
  });
  useEffect(() => {
    if (Platform.OS !== 'web' && !askedLocation && loc.permission === 'undetermined') askLocationOnce();
  }, [askedLocation, loc.permission]);
  const { ride, receivedAt } = useLiveRide();
  const activeRide = ride && ACTIVE.includes(ride.status) ? ride : null;

  const phase: Phase = trip.picking ? 'pick' : activeRide ? activeRide.status : trip.destination ? 'options' : 'idle';
  const userMoved = movedInPhase === phase;

  // ---------- Datos ----------
  const cell = loc.coords ? { lat: round(loc.coords.lat), lng: round(loc.coords.lng) } : null;
  const city = useQuery({ queryKey: ['city', cell], queryFn: () => api.resolveCity(cell!), enabled: Boolean(cell), staleTime: 30 * 60_000 });
  const saved = useQuery({ queryKey: ['saved-places'], queryFn: api.savedPlaces, enabled: Boolean(token) });
  const nearby = useQuery({
    queryKey: ['nearby', cell],
    queryFn: () => api.nearby(cell!),
    enabled: Boolean(cell) && (phase === 'idle' || phase === 'options'),
    refetchInterval: 4000,
  });
  // Sin GPS ni origen elegido, el punto de partida sería inventado: pedimos elegirlo.
  const needsOrigin = loc.fallback && !trip.origin;
  const quote = useQuery({
    queryKey: ['quote', origin?.lat, origin?.lng, trip.destination?.lat, trip.destination?.lng],
    queryFn: () => api.quote(origin!, trip.destination!),
    enabled: Boolean(origin && trip.destination) && !activeRide && !needsOrigin,
    staleTime: 4 * 60_000,
    refetchInterval: 4.5 * 60_000,
  });
  const chatOpen = activeRide && activeRide.status !== 'searching';
  const messages = useQuery({
    queryKey: ['messages', activeRide?.id],
    queryFn: () => api.messages(activeRide!.id),
    enabled: Boolean(chatOpen),
    refetchInterval: 4000,
  });
  const driverMessages = messages.data?.messages.filter((m) => m.sender === 'driver').length ?? 0;
  const unread = activeRide ? Math.max(0, driverMessages - (seen[activeRide.id] ?? 0)) : 0;

  const [waitlisted, setWaitlisted] = useState(false);

  // ---------- Rutas decodificadas ----------
  const quotePath = useMemo(() => (quote.data ? decodePolyline(quote.data.polyline) : []), [quote.data]);
  const ridePolyline = activeRide?.polyline;
  const approachPolyline = activeRide?.approachPolyline;
  const ridePath = useMemo(() => (ridePolyline ? decodePolyline(ridePolyline) : []), [ridePolyline]);
  const approachPath = useMemo(() => (approachPolyline ? decodePolyline(approachPolyline) : []), [approachPolyline]);

  // ---------- Transiciones del viaje (avisos y vibraciones) ----------
  const lastStatus = useRef<RideStatus | null>(null);
  useEffect(() => {
    if (!ride) return;
    const prev = lastStatus.current;
    lastStatus.current = ride.status;
    if (prev === ride.status) return;
    if (ride.status === 'accepted' && prev === 'searching') toast.success(`¡${ride.driver?.firstName} aceptó tu viaje!`, 'Ya está en camino.');
    if (ride.status === 'arrived' && prev) toast.success('Tu conductor llegó', 'Decile tu PIN al subir.');
    if (ride.status === 'in_progress' && prev) haptic.success();
    if (ride.status === 'completed') {
      trip.setRideId(null);
      trip.reset();
      router.push({ pathname: '/rate', params: { rideId: ride.id } });
    }
    if (ride.status === 'no_drivers') {
      trip.setRideId(null);
      toast.error('No encontramos conductores', 'Probá de nuevo en unos minutos o elegí otro tipo de viaje.');
    }
    if (ride.status === 'canceled') {
      trip.setRideId(null);
      if (ride.canceledBy !== 'rider') toast.error('El viaje se canceló', ride.cancelReason ?? undefined);
      else trip.reset();
    }
  }, [ride, trip]);

  // ---------- Cámara ----------
  const topInset = insets.top + 64;
  const mapPadding = { top: topInset, right: 0, bottom: sheetH - 16, left: 0 };
  const visibleCenterY = topInset + (height - topInset - sheetH) / 2;
  const fitPadding = { top: 40, right: 72, bottom: 36, left: 72 };
  // El auto se dibuja siempre sobre la calle: el GPS puede caer dentro de una manzana o un edificio.
  const rawDriverAt = activeRide?.driverLocation ?? null;
  const activeStatus = activeRide?.status;
  const driverAt = useMemo(
    () => snapToPath(rawDriverAt, activeStatus === 'in_progress' ? ridePath : approachPath),
    [rawDriverAt, activeStatus, ridePath, approachPath],
  );

  const frameCamera = useEffectEvent(() => {
    const m = map.current;
    if (!m || userMoved) return;
    if (phase === 'idle' && loc.coords) m.centerOn(loc.coords, 15.4);
    else if (phase === 'options' && origin && trip.destination) m.fitTo([origin, trip.destination, ...quotePath], fitPadding);
    else if (phase === 'searching' && activeRide) m.centerOn(activeRide.origin, 16);
    else if (phase === 'accepted' && activeRide && driverAt) m.fitTo([driverAt, activeRide.origin], { ...fitPadding, top: 70 });
    else if (phase === 'arrived' && activeRide) m.centerOn(activeRide.origin, 16.6);
    else if (phase === 'in_progress' && activeRide && driverAt) m.fitTo([driverAt, activeRide.destination], { ...fitPadding, top: 70 });
  });

  // Solo re-encuadramos al cambiar de paso, de panel o al llegar la ruta: no en cada posición del auto.
  const coordsKey = loc.coords ? `${round(loc.coords.lat)},${round(loc.coords.lng)}` : '';
  const hasDriver = Boolean(driverAt);
  useEffect(() => {
    const timer = setTimeout(frameCamera, 120);
    return () => clearTimeout(timer);
  }, [phase, sheetH, quotePath, coordsKey, hasDriver, userMoved]);

  // Radar: se dibuja exactamente sobre el punto de recogida.
  const [radar, setRadar] = useState<{ rideId: string; y: number } | null>(null);
  const placeRadar = useEffectEvent(async () => {
    if (!activeRide) return;
    const p = await map.current?.pointOf(activeRide.origin);
    setRadar({ rideId: activeRide.id, y: p ? p.y : visibleCenterY });
  });
  useEffect(() => {
    if (phase !== 'searching') return;
    const id = setTimeout(placeRadar, 800);
    return () => clearTimeout(id);
  }, [phase, sheetH]);
  const radarY = phase === 'searching' && radar && radar.rideId === activeRide?.id ? radar.y : null;

  // ---------- Elegir en el mapa ----------
  const [pickPoint, setPickPoint] = useState<LatLng | null>(null);
  const [lifted, setLifted] = useState(false);
  const pickKey = pickPoint ? [Math.round(pickPoint.lat * 1e4), Math.round(pickPoint.lng * 1e4)] : null;
  const pickPlace = useQuery({
    queryKey: ['reverse-pick', pickKey],
    queryFn: () => api.reverse(pickPoint!),
    enabled: Boolean(pickPoint) && phase === 'pick',
    staleTime: 10 * 60_000,
  });
  const readCenter = async () => {
    const c = await map.current?.coordinateAt({ x: width / 2, y: visibleCenterY });
    if (c) setPickPoint(c);
  };
  const readPickPoint = useEffectEvent(readCenter);
  useEffect(() => {
    if (phase !== 'pick') return;
    const id = setTimeout(readPickPoint, 700);
    return () => clearTimeout(id);
  }, [phase]);

  // ---------- Acciones ----------
  // La API usa (pasajero, cotización) como clave del pedido: repetirla devuelve el mismo viaje aunque ya se haya
  // cancelado o terminado. Una cotización con un viaje creado se descarta y el próximo pedido pide otra.
  // Si el pedido falla sin respuesta, se reintenta con la misma (la API devuelve el viaje y no lo duplica).
  const usedQuotes = useRef(new Set<string>());
  const requestedQuote = useRef<string | null>(null);
  const request = useMutation({
    mutationFn: async () => {
      let quoteId = quote.data!.id;
      if (usedQuotes.current.has(quoteId)) {
        const fresh = await quote.refetch();
        if (!fresh.data) throw new ApiError(0, 'quote_unavailable', 'No pudimos actualizar el precio. Probá de nuevo.');
        quoteId = fresh.data.id;
      }
      requestedQuote.current = quoteId;
      return api.requestRide({ quoteId, rideType: trip.rideType, paymentMethod, note: trip.note || undefined });
    },
    onSuccess: ({ ride: created }) => {
      if (requestedQuote.current) usedQuotes.current.add(requestedQuote.current);
      haptic.success();
      queryClient.setQueryData(['ride', created.id], { ride: created });
      lastStatus.current = created.status;
      trip.setRideId(created.id);
      if (trip.destination) addRecent(trip.destination);
      askForPush('rider', api.registerPushDevice);
    },
    onError: async (e) => {
      if (e instanceof ApiError && (e.code === 'quote_expired' || e.code === 'idempotency_conflict')) {
        await quote.refetch();
        toast.info('Actualizamos el precio', 'Revisalo y confirmá de nuevo.');
      } else if (e instanceof ApiError && e.code === 'ride_in_progress') {
        const res = await api.activeRide().catch(() => null);
        if (res?.ride) trip.setRideId(res.ride.id);
      } else {
        toast.error('No pudimos pedir el viaje', e instanceof ApiError ? e.message : undefined);
      }
    },
  });

  const confirm = () => {
    if (!token) {
      router.push({ pathname: '/auth/methods', params: { mode: 'rider', from: 'home' } });
      return;
    }
    request.mutate();
  };

  const cancel = (r: Ride) => router.push({ pathname: '/cancel', params: { rideId: r.id, status: r.status } });

  const joinWaitlist = async () => {
    if (!loc.coords) return;
    await api.joinWaitlist({ ...loc.coords }).catch(() => null);
    setWaitlisted(true);
    toast.success('¡Listo!', 'Te avisamos apenas MOVI llegue a tu ciudad.');
  };

  const enableLocation = async () => {
    if (loc.permission === 'denied') {
      if (Platform.OS === 'web') {
        toast.info('Ubicación bloqueada', 'Permitila desde la configuración del navegador.');
        return;
      }
      toast.info('Activá la ubicación', 'Abrí Ajustes para permitir que MOVI vea dónde estás.');
      Linking.openSettings().catch(() => {});
      return;
    }
    await Location.requestForegroundPermissionsAsync().catch(() => null);
    loc.refresh();
  };

  const recenter = () => {
    haptic.tap();
    if (loc.fallback) {
      enableLocation();
      return;
    }
    loc.refresh();
    setMovedInPhase(null);
    if (phase === 'idle' && loc.coords) map.current?.centerOn(loc.coords, 15.6);
  };

  // ---------- Botones flotantes que siguen al panel ----------
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: -visibleHeight.value }] }));

  // ---------- Contenido del mapa según el paso ----------
  const selectedOption = quote.data?.options.find((o) => o.rideType === trip.rideType) ?? quote.data?.options[0];

  const mapContent = (() => {
    switch (phase) {
      case 'idle':
        return <NearbyCars cars={nearby.data?.drivers ?? []} />;
      case 'options':
        if (!origin || !trip.destination) return null;
        if (needsOrigin) {
          return (
            <>
              <StopPin coordinate={trip.destination} kind="destination" />
              <PinLabel coordinate={trip.destination} title={trip.destination.title} />
            </>
          );
        }
        return (
          <>
            <NearbyCars cars={(nearby.data?.drivers ?? []).filter((c) => c.rideType === trip.rideType)} />
            {quotePath.length > 1 && <MapRoute points={quotePath} color={t.route} width={5} animateIn />}
            <StopPin coordinate={origin} kind="origin" />
            <StopPin coordinate={trip.destination} kind="destination" />
            <PinLabel coordinate={origin} title={origin.title} detail={selectedOption?.pickupEtaMin ? `${selectedOption.pickupEtaMin} min` : undefined} />
            <PinLabel coordinate={trip.destination} title={trip.destination.title} />
          </>
        );
      case 'searching':
        if (!activeRide) return null;
        return (
          <>
            <MapRoute points={ridePath} color={t.routeMuted} width={4} />
            <StopPin coordinate={activeRide.destination} kind="destination" />
          </>
        );
      case 'accepted':
      case 'arrived':
        if (!activeRide) return null;
        return (
          <>
            {phase === 'accepted' && driverAt && approachPath.length > 1 && (
              <MapRoute points={remainingPath(approachPath, driverAt)} color={t.route} width={4} dashed />
            )}
            <StopPin coordinate={activeRide.origin} kind="origin" />
            <PinLabel
              coordinate={activeRide.origin}
              title={phase === 'arrived' ? '¡Llegó!' : 'Recogida'}
              detail={phase === 'accepted' && activeRide.etaS !== null ? `${etaMinutes(activeRide.etaS)} min` : undefined}
            />
            <DriverCar pose={driverAt} color={activeRide.driver?.vehicle.colorHex} moto={activeRide.rideType === 'moto'} />
          </>
        );
      case 'in_progress':
        if (!activeRide) return null;
        return (
          <>
            {driverAt && <MapRoute points={remainingPath(ridePath, driverAt)} color={t.route} width={5} />}
            <StopPin coordinate={activeRide.destination} kind="destination" />
            <PinLabel coordinate={activeRide.destination} title={activeRide.destination.title} />
            <DriverCar pose={driverAt} color={activeRide.driver?.vehicle.colorHex} moto={activeRide.rideType === 'moto'} />
          </>
        );
      default:
        return null;
    }
  })();

  // ---------- Panel inferior según el paso ----------
  const panel = (() => {
    switch (phase) {
      case 'pick':
        return (
          <PickPanel
            key="pick"
            target={trip.picking ?? 'destination'}
            place={pickPlace.data?.place ?? null}
            loading={lifted || pickPlace.isFetching || !pickPoint}
            onCancel={() => {
              setPickPoint(null);
              trip.setPicking(null);
            }}
            onConfirm={() => {
              const place = pickPlace.data?.place;
              if (!place || !pickPoint) return;
              const stop = { ...pickPoint, title: place.title, address: place.subtitle };
              if (trip.picking === 'origin') trip.setOrigin(stop);
              else trip.setDestination(stop);
              setPickPoint(null);
              trip.setPicking(null);
            }}
          />
        );
      case 'options':
        return (
          <OptionsPanel
            key="options"
            destination={trip.destination!}
            quote={quote.data}
            loading={quote.isLoading}
            error={quote.error ? (quote.error instanceof ApiError ? quote.error.message : 'No pudimos cotizar.') : null}
            rideType={trip.rideType}
            paymentMethod={paymentMethod}
            note={trip.note}
            requesting={request.isPending}
            onSelect={trip.setRideType}
            onBack={() => trip.setDestination(null)}
            onRetry={() => quote.refetch()}
            onConfirm={confirm}
            needsOrigin={needsOrigin}
            onChooseOrigin={() => router.push({ pathname: '/search', params: { target: 'origin' } })}
          />
        );
      case 'searching':
        return <SearchingPanel key="searching" ride={activeRide!} onCancel={() => cancel(activeRide!)} canceling={false} />;
      case 'accepted':
      case 'arrived':
        return <DriverPanel key="driver" ride={activeRide!} receivedAt={receivedAt} unread={unread} onCancel={() => cancel(activeRide!)} />;
      case 'in_progress':
        return <TripPanel key="trip" ride={activeRide!} receivedAt={receivedAt} unread={unread} />;
      default:
        return (
          <HomePanel
            key="idle"
            firstName={user?.firstName}
            city={city.data?.city ?? null}
            saved={saved.data?.places ?? []}
            recents={recents}
            waitlisted={waitlisted}
            onSearch={() => router.push({ pathname: '/search', params: { target: 'destination' } })}
            onPickOnMap={() => trip.setPicking('destination')}
            onGo={(stop) => {
              addRecent(stop);
              trip.setDestination(stop);
            }}
            onAddSaved={(kind) => router.push({ pathname: '/search', params: { target: kind } })}
            onChooseType={(type) => {
              trip.setRideType(type);
              router.push({ pathname: '/search', params: { target: 'destination' } });
            }}
            onWaitlist={joinWaitlist}
            locationOff={loc.fallback}
            onEnableLocation={enableLocation}
          />
        );
    }
  })();

  const inRide = Boolean(activeRide);

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <MoviMap
        ref={map}
        initialCenter={loc.coords ?? { lat: -27.4862, lng: -55.1196 }}
        padding={mapPadding}
        showsUserLocation={loc.permission === 'granted'}
        interactive={phase !== 'searching'}
        onUserPan={() => {
          if (!userMoved) setMovedInPhase(phase);
        }}
        onRegionChangeStart={() => phase === 'pick' && setLifted(true)}
        onRegionChangeEnd={() => {
          if (phase !== 'pick') return;
          setLifted(false);
          readCenter();
        }}>
        {mapContent}
      </MoviMap>

      {phase === 'searching' && radarY !== null && <Radar centerY={radarY} />}
      {phase === 'pick' && <CenterPin centerY={visibleCenterY} lifted={lifted} />}

      {/* Barra superior */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        {inRide ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.topRow} pointerEvents="box-none">
            <Glass style={styles.statusPill}>
              <View style={[styles.statusDot, { backgroundColor: phase === 'searching' ? t.accent : t.success }]} />
              <Text variant="subhead" weight="bold">
                {phase === 'searching' ? 'Buscando conductor' : phase === 'in_progress' ? 'En viaje' : phase === 'arrived' ? 'Tu conductor llegó' : 'Conductor en camino'}
              </Text>
            </Glass>
            <IconButton icon={Shield} label="Centro de seguridad" variant="glass" onPress={() => router.push({ pathname: '/safety', params: { rideId: activeRide!.id } })} />
          </Animated.View>
        ) : phase !== 'pick' ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.topRow} pointerEvents="box-none">
            <PressableScale onPress={() => router.push('/account')} accessibilityLabel="Tu cuenta" scaleTo={0.92}>
              <Glass interactive style={styles.avatarBtn}>
                {user ? (
                  <Text variant="headline" weight="extrabold">
                    {(user.firstName ?? 'M')[0]}
                  </Text>
                ) : (
                  <Menu size={20} color={t.text} strokeWidth={2.3} />
                )}
              </Glass>
            </PressableScale>
            {token ? <IconButton icon={History} label="Tus viajes" variant="glass" onPress={() => router.push('/activity')} /> : null}
          </Animated.View>
        ) : null}
      </View>

      {/* Ubicarme: flota justo arriba del panel */}
      {!inRide && phase !== 'pick' ? (
        <Animated.View style={[styles.floating, floating]} pointerEvents="box-none">
          <IconButton icon={LocateFixed} label="Centrar en mi ubicación" variant="glass" onPress={recenter} size={46} />
        </Animated.View>
      ) : null}

      <MapSheet visibleHeight={visibleHeight} onHeightChange={setSheetH} collapsible={phase === 'idle'} collapsedHeight={196}>
        {panel}
      </MapSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: gutter - 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  avatarBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22 },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  floating: { position: 'absolute', right: gutter - 4, bottom: 14 },
});
