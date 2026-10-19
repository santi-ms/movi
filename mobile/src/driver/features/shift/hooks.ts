import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { toast } from '@/components/ui/Toast';
import { config } from '@/config';
import { api, ApiError } from '@/driver/lib/api';
import { haversine } from '@/lib/geo';
import { haptic } from '@/lib/haptics';
import type { DriverRide, DriverState, Fix, LatLng } from '@/driver/lib/types';
import { setBackgroundTracking } from '@/driver/lib/tracking';
import { useSession } from '@/driver/store/session';

export const SHIFT_KEY = ['driver', 'shift'] as const;
export const ACTIVE = ['accepted', 'arrived', 'in_progress'] as const;
export const isActive = (r: DriverRide | null | undefined): r is DriverRide => Boolean(r && (ACTIVE as readonly string[]).includes(r.status));

export type Pose = LatLng & { heading: number; speed: number | null; accuracy: number | null; timestamp: number };

const rad = (d: number) => (d * Math.PI) / 180;
function bearing(a: LatLng, b: LatLng) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Rumbo del GPS si el auto se mueve; si no, el del último desplazamiento (parado no gira). */
export function toPose(loc: Location.LocationObject, prev: Pose | null): Pose {
  const p = { lat: loc.coords.latitude, lng: loc.coords.longitude };
  const gps = loc.coords.heading;
  let heading = prev?.heading ?? 0;
  if (gps !== null && gps >= 0 && (loc.coords.speed ?? 0) > 1.2) heading = gps;
  else if (prev && haversine(prev, p) > 6) heading = bearing(prev, p);
  return { ...p, heading, speed: loc.coords.speed, accuracy: loc.coords.accuracy, timestamp: loc.timestamp };
}

const toFix = (p: Pose): Fix => ({ lat: p.lat, lng: p.lng, heading: p.heading, speed: p.speed, accuracy: p.accuracy });

/** GPS del celular con la app abierta (para el mapa y para mandarle la posición al pasajero). */
export function useDeviceLocation() {
  const [pose, setPose] = useState<Pose | null>(null);
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (!alive) return;
      if (!perm?.granted) {
        setPermission(perm?.canAskAgain === false || perm?.status === 'denied' ? 'denied' : 'undetermined');
        return;
      }
      setPermission('granted');
      const last = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60_000 }).catch(() => null);
      if (alive && last) setPose((prev) => prev ?? toPose(last, null));
      const watch = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 4 },
        (loc) => setPose((prev) => toPose(loc, prev)),
      ).catch(() => null);
      if (alive) sub = watch;
      else watch?.remove();
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [nonce]);

  // Al volver de Ajustes (o de Waze) revisamos el permiso y reanudamos el GPS.
  useEffect(() => {
    const s = AppState.addEventListener('change', (state) => state === 'active' && setNonce((n) => n + 1));
    return () => s.remove();
  }, []);

  const request = async () => {
    const result = await Location.requestForegroundPermissionsAsync().catch(() => null);
    setNonce((n) => n + 1);
    return Boolean(result?.granted);
  };

  /** Posición puntual para cuando todavía no llegó ninguna del GPS. */
  const current = async (): Promise<Pose | null> => {
    if (pose && Date.now() - pose.timestamp < 20_000) return pose;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    return loc && Date.now() - loc.timestamp < 20_000 ? toPose(loc, null) : null;
  };

  return { pose, permission, request, current };
}

/**
 * Estado de la jornada. Con la pantalla abierta, cada 3 s manda la ubicación y en
 * la misma respuesta recibe el viaje en curso o el pedido entrante.
 * Fuera de línea solo consulta cada 15 s (sin mandar la ubicación).
 */
export function useShift(pose: Pose | null) {
  const queryClient = useQueryClient();
  const token = useSession((s) => s.token);
  const approved = useSession((s) => s.account?.status === 'approved' && Boolean(s.driver));
  const poseRef = useRef(pose);
  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  return useQuery({
    queryKey: SHIFT_KEY,
    queryFn: async () => {
      const prev = queryClient.getQueryData<DriverState>(SHIFT_KEY);
      const at = poseRef.current;
      const sharing = Boolean(prev?.online || prev?.ride);
      if (sharing && at && Date.now() - at.timestamp < 20_000) {
        try {
          return (await api.ping(toFix(at))).state;
        } catch (e) {
          // 409 `tracking_inactive`: el servidor ya no comparte la ubicación (se desconectó desde otro lado o venció).
          // Se toma el estado real y se apaga el seguimiento en segundo plano en vez de mostrar un error.
          if (!(e instanceof ApiError && e.code === 'tracking_inactive')) throw e;
          void setBackgroundTracking(false);
        }
      }
      return (await api.state()).state;
    },
    enabled: Boolean(token) && approved,
    refetchInterval: (q) => (q.state.data?.online || q.state.data?.ride ? config.pingIntervalMs : 15_000),
    staleTime: 0,
  });
}

const failed = (title: string) => (e: unknown) => {
  if (e instanceof ApiError && e.code === 'offer_gone') {
    toast.info('El pedido ya no está disponible', 'Otro conductor lo tomó o el pasajero canceló.');
    return;
  }
  toast.error(title, e instanceof ApiError ? e.message : undefined);
};

/** Acciones de la jornada. Cada respuesta actualiza el estado al instante, sin esperar la próxima consulta. */
export function useShiftActions() {
  const queryClient = useQueryClient();
  const setState = (state: DriverState) => queryClient.setQueryData(SHIFT_KEY, state);
  const applyRide = (ride: DriverRide) => {
    queryClient.setQueryData<DriverState>(SHIFT_KEY, (old) => {
      if (!old) return old;
      const unpaidCash = ride.status === 'completed' && ride.paymentMethod === 'cash' && ride.paymentStatus !== 'paid';
      return {
        ...old,
        offer: null,
        ride: isActive(ride) ? ride : null,
        toCollect: unpaidCash ? ride : old.toCollect?.id === ride.id ? null : old.toCollect,
      };
    });
    queryClient.setQueryData(['driver', 'ride', ride.id], { ride });
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: SHIFT_KEY });
  const refreshEarnings = () => queryClient.invalidateQueries({ queryKey: ['driver', 'earnings'] });

  return {
    online: useMutation({
      mutationFn: (at: Pose) => api.goOnline(toFix(at)),
      onSuccess: ({ state }) => {
        haptic.success();
        setState(state);
      },
      onError: failed('No pudimos conectarte'),
    }),
    offline: useMutation({
      mutationFn: api.goOffline,
      onSuccess: ({ state }) => {
        haptic.tap();
        setState(state);
      },
      onError: failed('No pudimos desconectarte'),
    }),
    accept: useMutation({
      mutationFn: (rideId: string) => api.accept(rideId),
      onSuccess: ({ ride }) => {
        haptic.success();
        applyRide(ride);
      },
      onError: (e) => {
        failed('No pudimos aceptar el pedido')(e);
        refresh();
      },
    }),
    reject: useMutation({
      mutationFn: (rideId: string) => api.reject(rideId),
      onSuccess: ({ state }) => setState(state),
      onError: () => refresh(),
    }),
    arrive: useMutation({
      mutationFn: (rideId: string) => api.arrive(rideId),
      onSuccess: ({ ride }) => {
        haptic.success();
        applyRide(ride);
      },
      onError: (e) => {
        failed('Todavía no')(e);
        // 409 `arrival_unavailable`: el viaje o la ubicación cambió; se vuelve a pedir el estado real.
        if (e instanceof ApiError && e.code === 'arrival_unavailable') refresh();
      },
    }),
    complete: useMutation({
      mutationFn: (rideId: string) => api.complete(rideId),
      onSuccess: ({ ride }) => {
        haptic.success();
        applyRide(ride);
        refreshEarnings();
        if (ride.paymentMethod === 'mercadopago') toast.success('¡Viaje terminado!', 'El pasajero paga con Mercado Pago desde su app.');
      },
      onError: failed('No pudimos terminar el viaje'),
    }),
    collect: useMutation({
      mutationFn: (rideId: string) => api.collectCash(rideId),
      onSuccess: ({ ride }) => {
        haptic.success();
        applyRide(ride);
        refreshEarnings();
      },
      onError: failed('No pudimos registrar el cobro'),
    }),
    cancel: useMutation({
      mutationFn: ({ rideId, reason }: { rideId: string; reason?: string }) => api.cancel(rideId, reason),
      onSuccess: ({ ride }) => {
        haptic.warning();
        applyRide(ride);
        toast.info('Viaje cancelado', ride.cancelReason ?? undefined);
      },
      onError: failed('No pudimos cancelar'),
    }),
    applyRide,
    refresh,
  };
}
