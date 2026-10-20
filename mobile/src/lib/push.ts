import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { config } from '@/config';
import { confirmAction } from '@/lib/confirm';
import { appStorage } from '@/lib/storage';
import { markSeen, parsePushData, routeFor, UUID, type PushMode } from '@/lib/push-core';
import { usePrefs } from '@/store/prefs';

/**
 * Avisos push (Expo). Apagados por defecto: se encienden con EXPO_PUBLIC_PUSH_ENABLED=true y un proyecto de Expo
 * (EXPO_PUBLIC_EAS_PROJECT_ID) después de activar "Push Notifications" en el App ID y subir la clave de APNs (docs/PUSH.md).
 * Los avisos son genéricos y llevan solo {rideId, kind, deliveryId}: la app consulta el viaje autenticado, que es la fuente de verdad.
 */
export type { PushData, PushMode } from '@/lib/push-core';
export { markSeen, parsePushData, routeFor } from '@/lib/push-core';

export const pushSupported = Platform.OS !== 'web' && Device.isDevice && config.pushEnabled && Boolean(config.easProjectId);

const DEVICE_KEY = 'movi.push.device';
const SEEN_KEY = 'movi.push.seen';

/** UUID estable por instalación: la API lo usa para actualizar o rotar el token del mismo teléfono. */
export async function deviceId(): Promise<string> {
  const stored = await appStorage.getItem(DEVICE_KEY);
  if (typeof stored === 'string' && UUID.test(stored)) return stored;
  const id = Crypto.randomUUID();
  await appStorage.setItem(DEVICE_KEY, id);
  return id;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function permissionState(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync().catch(() => null);
  if (!p) return 'undetermined';
  return p.granted ? 'granted' : p.canAskAgain === false || p.status === 'denied' ? 'denied' : 'undetermined';
}

/** Registra este teléfono para el modo indicado. No pide el permiso: eso lo hace `askForPush` en un momento con sentido. */
export async function registerDevice(register: (body: { deviceId: string; token: string }) => Promise<unknown>): Promise<boolean> {
  if (!pushSupported || (await permissionState()) !== 'granted') return false;
  try {
    const projectId = config.easProjectId || (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await register({ deviceId: await deviceId(), token });
    return true;
  } catch {
    return false; // sin red o sin credenciales de Expo: se reintenta al volver a la app
  }
}

/** Mantiene el teléfono registrado mientras haya sesión; reintenta al volver a la app (por si el token rotó). */
export function usePushRegistration(sessionToken: string | null, register: (body: { deviceId: string; token: string }) => Promise<unknown>) {
  useEffect(() => {
    if (!sessionToken || !pushSupported) return;
    void registerDevice(register);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void registerDevice(register));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken]);
}

const COPY: Record<PushMode, { title: string; message: string }> = {
  rider: { title: 'Avisos de tu viaje', message: 'Te avisamos cuando un conductor acepta, está por llegar y cuando termina el viaje, aunque tengas la app cerrada.' },
  driver: { title: 'Avisos de pedidos', message: 'Te avisamos cuando hay un pedido nuevo para vos y cuando llega un mensaje, aunque no tengas la app abierta.' },
};

/**
 * Pregunta una sola vez, en un momento con sentido (al pedir un viaje o al conectarse), si quiere recibir avisos.
 * Primero explica el porqué con un aviso propio; solo si acepta aparece el permiso del sistema.
 */
export function askForPush(mode: PushMode, register: (body: { deviceId: string; token: string }) => Promise<unknown>) {
  if (!pushSupported) return;
  void (async () => {
    if ((await permissionState()) !== 'undetermined') return;
    const copy = COPY[mode];
    confirmAction({
      title: copy.title,
      message: copy.message,
      confirmLabel: 'Activar avisos',
      cancelLabel: 'Ahora no',
      destructive: false,
      onConfirm: async () => {
        const res = await Notifications.requestPermissionsAsync().catch(() => null);
        if (res?.granted) await registerDevice(register);
      },
    });
  })();
}

/** Cómo se muestra un aviso con la app abierta: como banner, sin sonido propio ni número en el ícono. */
export function setupNotificationHandler() {
  if (!pushSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Al tocar un aviso abre la pantalla que corresponde (también con la app cerrada). */
export function useNotificationRouting(ready: boolean) {
  // En la web no existe la API nativa; Platform.OS no cambia durante la vida de la app, así que el orden de los hooks es estable.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const response = Platform.OS === 'web' ? null : Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!pushSupported || !ready || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const data = parsePushData(response.notification.request.content.data);
    if (!data) return;
    void (async () => {
      const raw = await appStorage.getItem(SEEN_KEY);
      const stored: string[] = typeof raw === 'string' ? (JSON.parse(raw) as string[]) : [];
      const { fresh, seen } = markSeen(data.deliveryId, Array.isArray(stored) ? stored : []);
      if (!fresh) return;
      await appStorage.setItem(SEEN_KEY, JSON.stringify(seen));
      const target = routeFor(data, usePrefs.getState().mode);
      router.push(target.params ? { pathname: target.pathname, params: target.params } : target.pathname);
    })();
  }, [response, ready]);
}
