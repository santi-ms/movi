import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { useSession } from '@/driver/store/session';

import { api, ApiError } from './api';

/**
 * Ubicación en segundo plano: cuando el conductor abre Google Maps o Waze, MOVI
 * queda atrás y deja de correr la pantalla principal. Esta tarea sigue mandando
 * la posición para que el pasajero vea el auto moverse. No funciona en Expo Go
 * (hace falta un build propio); ahí la app avisa y sigue solo en primer plano.
 */
export const LOCATION_TASK = 'movi-conductor-location';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const backgroundSupported = Platform.OS !== 'web' && !isExpoGo;

let lastSentAt = 0;

if (backgroundSupported) {
  // Tiene que definirse en el ámbito global: iOS puede despertar la app sin pantallas montadas.
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    // Con la app a la vista, la ubicación (y los pedidos) los maneja la pantalla principal.
    if (AppState.currentState === 'active') return;
    const token = useSession.getState().token;
    const last = data.locations[data.locations.length - 1]!;
    if (!token || Date.now() - lastSentAt < 4000) return;
    lastSentAt = Date.now();
    await api
      .pingBackground(
        {
          lat: last.coords.latitude,
          lng: last.coords.longitude,
          heading: last.coords.heading,
          speed: last.coords.speed,
          accuracy: last.coords.accuracy,
        },
        token,
      )
      .catch(async (e) => {
        // 409 `tracking_inactive`: ya no corresponde compartir la ubicación (está desconectado y sin viaje): se apaga.
        if (e instanceof ApiError && e.code === 'tracking_inactive') await setBackgroundTracking(false);
      });
  });
}

export type TrackingResult = 'on' | 'off' | 'unavailable' | 'denied';

/** Prende o apaga el envío en segundo plano (mientras está en línea o en un viaje). */
export async function setBackgroundTracking(on: boolean): Promise<TrackingResult> {
  if (!backgroundSupported) return 'unavailable';
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  if (!on) {
    if (started) await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => {});
    return 'off';
  }
  if (started) return 'on';
  const permission = await Location.getBackgroundPermissionsAsync().catch(() => null);
  if (!permission?.granted) return 'denied';
  try {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000,
      distanceInterval: 15,
      activityType: Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'MOVI Conductor',
        notificationBody: 'Compartiendo tu ubicación mientras estás en línea',
        notificationColor: '#FFC915',
      },
    });
    return 'on';
  } catch {
    return 'unavailable';
  }
}

/** Pide "Permitir siempre" (en iOS llega como segundo aviso, después de "Al usar la app"). */
export async function requestBackgroundPermission() {
  if (!backgroundSupported) return false;
  const result = await Location.requestBackgroundPermissionsAsync().catch(() => null);
  return Boolean(result?.granted);
}
