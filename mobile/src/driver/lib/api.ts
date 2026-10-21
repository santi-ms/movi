import { config } from '@/config';
import { appHeaders } from '@/lib/app-info';
import { ApiError, type SocialBody, type SocialResult } from '@/lib/api';
import { net } from '@/store/app-status';
import { useSession } from '@/driver/store/session';

import type { Account, BlockedRider, ChatMessage, MpStatus, Driver, DriverDocument, DocumentKind, DriverRide, DriverState, Earnings, Fix, ProfileInput, HistoryPage } from './types';

// Mismo error que la API del pasajero: así `instanceof ApiError` vale en toda la app.
export { ApiError };

async function request<T>(method: string, path: string, body?: unknown, token = useSession.getState().token, timeoutMs = 15_000): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${config.apiUrl}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...appHeaders,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    // Leer el cuerpo también entra en el timeout; nunca aceptar HTML/JSON roto como éxito.
    if (res.status === 401 && token && useSession.getState().token === token) {
      useSession.getState().signOut();
      net.sessionExpired('driver');
    }
    const data = (await res.json()) as { error?: { code: string; message: string } };
    net.reachable();
    if (res.status === 426) net.upgradeRequired();
    if (!res.ok) throw new ApiError(res.status, data.error?.code ?? 'unknown', data.error?.message ?? 'Algo salió mal. Probá de nuevo.');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    net.unreachable();
    throw new ApiError(0, 'network', 'Sin conexión. Revisá tu señal e intentá de nuevo.');
  } finally {
    clearTimeout(timeout);
  }

}

const fixBody = (f: Fix) => ({ lat: f.lat, lng: f.lng, heading: f.heading ?? null, speed: f.speed ?? null, accuracy: f.accuracy ?? null });

export const api = {
  startOtp: (phone: string) =>
    request<{ phone: string; channel: 'sms' | 'dev' | 'review'; resendAfterS: number; devCode?: string }>(
      'POST',
      '/v1/driver/auth/otp/start',
      { phone },
    ),
  verifyOtp: (phone: string, code: string, device?: string, linkToken?: string) =>
    request<{ token: string; isNew: boolean; account: Account; driver: Driver | null }>('POST', '/v1/driver/auth/otp/verify', {
      phone,
      code,
      device,
      linkToken,
    }),
  socialSignIn: (body: SocialBody) =>
    request<SocialResult<{ token: string; isNew: boolean; account: Account; driver: Driver | null }>>('POST', '/v1/driver/auth/social', body, null),
  /** Sin SMS: con la sesión de pasajero (verificada hace menos de 10 min) abre la de conductor. */
  fromPassenger: (riderToken: string, device?: string) =>
    request<{ token: string; isNew: boolean; account: Account; driver: Driver | null }>('POST', '/v1/driver/auth/from-passenger', { device }, riderToken),
  logout: () => request<{ ok: true }>('POST', '/v1/driver/auth/logout'),

  me: () => request<{ account: Account; driver: Driver | null }>('GET', '/v1/driver/me'),
  saveProfile: (input: ProfileInput) => request<{ account: Account; driver: Driver }>('PUT', '/v1/driver/profile', input),
  deleteMe: () => request<{ ok: true }>('DELETE', '/v1/driver/me'),
  /** Cuenta rechazada que corrigió sus datos o documentos: vuelve a la cola de revisión. */
  reapply: () => request<{ ok: true; status: 'pending' }>('POST', '/v1/driver/reapply'),

  documents: () => request<{ items: DriverDocument[] }>('GET', '/v1/driver/documents'),
  /** Hasta ~3 MB en base64: con datos móviles puede tardar, por eso el tiempo de espera es mayor. */
  uploadDocument: (input: { kind: DocumentKind; mime: string; dataBase64: string }) =>
    request<DriverDocument>('POST', '/v1/driver/documents', input, undefined, 90_000),
  deleteDocument: (id: string) => request<{ ok: true }>('DELETE', `/v1/driver/documents/${id}`),

  state: () => request<{ state: DriverState }>('GET', '/v1/driver/state'),
  goOnline: (f: Fix) => request<{ state: DriverState }>('POST', '/v1/driver/online', fixBody(f)),
  goOffline: () => request<{ state: DriverState }>('POST', '/v1/driver/offline'),
  /** Ubicación + estado (pedidos, viaje) en una sola llamada, cada pocos segundos. */
  ping: (f: Fix) => request<{ state: DriverState }>('POST', '/v1/driver/location', fixBody(f)),
  /** Desde la tarea de segundo plano: solo mueve el auto en el mapa del pasajero. */
  pingBackground: (f: Fix, token: string) =>
    request<{ ok: true }>('POST', '/v1/driver/location', { ...fixBody(f), background: true }, token),

  accept: (rideId: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/offers/${rideId}/accept`),
  reject: (rideId: string) => request<{ state: DriverState }>('POST', `/v1/driver/offers/${rideId}/reject`),

  ride: (id: string) => request<{ ride: DriverRide }>('GET', `/v1/driver/rides/${id}`),
  arrive: (id: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/rides/${id}/arrive`),
  start: (id: string, pin: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/rides/${id}/start`, { pin }),
  complete: (id: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/rides/${id}/complete`),
  collectCash: (id: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/rides/${id}/cash`),
  cancel: (id: string, reason?: string) => request<{ ride: DriverRide }>('POST', `/v1/driver/rides/${id}/cancel`, { reason }),
  registerPushDevice: (body: { deviceId: string; token: string }) => request<{ id: string }>('POST', '/v1/driver/push/devices', body),
  reportRide: (id: string, input: { type: 'safety' | 'payment' | 'service' | 'technical' | 'other'; note?: string }) => request<{ id: string }>('POST', `/v1/driver/rides/${id}/report`, input),
  mpStatus: () => request<MpStatus>('GET', '/v1/driver/mp/status'),
  mpOAuthUrl: () => request<{ url: string }>('POST', '/v1/driver/mp/oauth/url'),
  mpDisconnect: () => request<{ ok: true }>('DELETE', '/v1/driver/mp'),
  blockRider: (rideId: string) => request<{ blocked: true; id: string }>('POST', `/v1/driver/rides/${rideId}/block`),
  blocks: () => request<{ blocks: BlockedRider[] }>('GET', '/v1/driver/blocks'),
  unblock: (id: string) => request<{ ok: true }>('DELETE', `/v1/driver/blocks/${id}`),
  messages: (id: string) => request<{ messages: ChatMessage[] }>('GET', `/v1/driver/rides/${id}/messages`),
  sendMessage: (id: string, body: string) => request<{ message: ChatMessage }>('POST', `/v1/driver/rides/${id}/messages`, { body }),

  earnings: (date?: string) => request<Earnings>('GET', `/v1/driver/earnings${date ? `?date=${date}` : ''}`),
  history: (cursor?: string) => request<HistoryPage>('GET', `/v1/driver/history${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),
};
