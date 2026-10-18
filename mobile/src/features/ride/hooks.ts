import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { config } from '@/config';
import { api } from '@/lib/api';
import type { LatLng, Ride, RideStatus, Stop } from '@/lib/types';
import { useSession } from '@/store/session';
import { useTrip } from '@/store/trip';

export const ACTIVE: RideStatus[] = ['searching', 'accepted', 'arrived', 'in_progress'];

type LocationState = {
  coords: LatLng | null;
  permission: 'granted' | 'denied' | 'undetermined';
  /** true si estamos usando la ubicación por defecto porque no hay GPS. */
  fallback: boolean;
};

/** Ubicación del pasajero: rápida (última conocida) y después precisa. */
export function useCurrentLocation() {
  const [state, setState] = useState<LocationState>({ coords: null, permission: 'undetermined', fallback: false });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (!alive) return;
      if (!perm?.granted) {
        setState({ coords: config.fallbackLocation, permission: perm?.canAskAgain === false || perm?.status === 'denied' ? 'denied' : 'undetermined', fallback: true });
        return;
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(() => null);
      if (alive && last) setState({ coords: { lat: last.coords.latitude, lng: last.coords.longitude }, permission: 'granted', fallback: false });
      const precise = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
      if (!alive) return;
      if (precise) setState({ coords: { lat: precise.coords.latitude, lng: precise.coords.longitude }, permission: 'granted', fallback: false });
      else if (!last) setState({ coords: config.fallbackLocation, permission: 'granted', fallback: true });
    })();
    return () => {
      alive = false;
    };
  }, [nonce]);

  // Al volver de Ajustes (por si activó el permiso) refrescamos.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNonce((n) => n + 1));
    return () => sub.remove();
  }, []);

  return { ...state, refresh: () => setNonce((n) => n + 1) };
}

const round = (n: number) => Math.round(n * 500) / 500;

/** Origen efectivo: el elegido a mano o "Tu ubicación" con la dirección más cercana. */
export function useOrigin(coords: LatLng | null): Stop | null {
  const chosen = useTrip((s) => s.origin);
  const key = coords ? [round(coords.lat), round(coords.lng)] : null;
  const { data } = useQuery({
    queryKey: ['reverse', key],
    queryFn: () => api.reverse(coords!),
    enabled: Boolean(coords) && !chosen,
    staleTime: 5 * 60_000,
  });
  if (chosen) return chosen;
  if (!coords) return null;
  return { ...coords, title: data?.place.title && data.place.title !== 'Ubicación en el mapa' ? data.place.title : 'Tu ubicación', address: data?.place.subtitle ?? null };
}

/** Sigue el viaje pedido en vivo (cada 2 s) y recupera uno en curso al abrir la app. */
export function useLiveRide() {
  const token = useSession((s) => s.token);
  const rideId = useTrip((s) => s.rideId);
  const setRideId = useTrip((s) => s.setRideId);

  const restore = useQuery({
    queryKey: ['ride', 'active'],
    queryFn: api.activeRide,
    enabled: Boolean(token) && !rideId,
    staleTime: Infinity,
  });

  useEffect(() => {
    const found = restore.data?.ride;
    if (found && ACTIVE.includes(found.status)) setRideId(found.id);
  }, [restore.data, setRideId]);

  const live = useQuery({
    queryKey: ['ride', rideId],
    queryFn: () => api.ride(rideId!),
    enabled: Boolean(token && rideId),
    refetchInterval: (q) => {
      const status = q.state.data?.ride.status;
      return status && !ACTIVE.includes(status) ? false : 2000;
    },
    staleTime: 0,
  });

  return { ride: (live.data?.ride ?? null) as Ride | null, loading: live.isLoading, receivedAt: live.dataUpdatedAt };
}
