import { config } from '@/config';
import { appHeaders } from '@/lib/app-info';
import { net } from '@/store/app-status';
import { useSession } from '@/store/session';

import type {
  BlockedDriver,
  ChatMessage,
  City,
  NearbyCar,
  PaymentMethod,
  Place,
  Quote,
  Ride,
  RideSummary,
  RideTypeId,
  SavedPlace,
  Stop,
  User,
} from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** La API cierra el chat cuando el viaje termina o se cancela (409 `chat_closed`): no es una falla, solo no hay más mensajes. */
export const isChatClosed = (e: unknown) => e instanceof ApiError && e.code === 'chat_closed';

export type SocialProvider = 'google' | 'apple';
export type SocialProfile = { firstName: string | null; lastName: string | null; email: string | null };
export type SocialBody = { provider: SocialProvider; idToken: string; nonce?: string; firstName?: string; lastName?: string; device?: string };
/** Identidad ya vinculada: entra directo. Si no, falta verificar el celular con SMS (`phone_required`) y se manda el `linkToken` junto al código. */
export type SocialResult<S> = ({ status: 'signed_in' } & S) | { status: 'phone_required'; linkToken: string; profile: SocialProfile };

/** Tiempo máximo de una consulta: con mala señal una conexión colgada no tiene que dejar la pantalla esperando para siempre. */
const REQUEST_TIMEOUT_MS = 15_000;

async function request<T>(method: string, path: string, body?: unknown, token = useSession.getState().token): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  let data: { error?: { code: string; message: string } } = {};
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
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
    // Leer el cuerpo también entra en el tiempo máximo; una respuesta correcta con el cuerpo cortado no es un éxito.
    try {
      data = (await res.json()) as typeof data;
    } catch {
      if (res.ok) throw new Error('cuerpo ilegible');
    }
  } catch {
    net.unreachable();
    throw new ApiError(0, 'network', 'Sin conexión. Revisá tu señal e intentá de nuevo.');
  } finally {
    clearTimeout(timeout);
  }
  net.reachable();
  if (!res.ok) {
    if (res.status === 401 && token && useSession.getState().token === token) {
      useSession.getState().signOut();
      net.sessionExpired('rider');
    }
    if (res.status === 426) net.upgradeRequired();
    throw new ApiError(res.status, data.error?.code ?? 'unknown', data.error?.message ?? 'Algo salió mal. Probá de nuevo.');
  }
  return data as T;
}

const q = (params: Record<string, string | number>) =>
  Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');

export const api = {
  startOtp: (phone: string) =>
    request<{ phone: string; channel: 'sms' | 'dev' | 'review'; resendAfterS: number; devCode?: string }>(
      'POST',
      '/v1/auth/otp/start',
      { phone },
    ),
  verifyOtp: (phone: string, code: string, device?: string, linkToken?: string) =>
    request<{ token: string; isNew: boolean; user: User }>('POST', '/v1/auth/otp/verify', { phone, code, device, linkToken }),
  /** Qué formas de ingreso con cuenta externa tiene configuradas la API (sin sesión). */
  providers: () => request<{ google: boolean; apple: boolean; phone: boolean; phoneRequired: boolean }>('GET', '/v1/auth/providers', undefined, null),
  socialSignIn: (body: SocialBody) =>
    request<SocialResult<{ token: string; isNew: boolean; user: User }>>('POST', '/v1/auth/social', body, null),
  /** Sin SMS: con la sesión de conductor (verificada hace menos de 10 min) abre la de pasajero. */
  fromDriver: (driverToken: string, device?: string) =>
    request<{ token: string; isNew: boolean; user: User }>('POST', '/v1/auth/from-driver', { device }, driverToken),
  logout: () => request<{ ok: true }>('POST', '/v1/auth/logout'),

  me: () => request<{ user: User }>('GET', '/v1/me'),
  updateMe: (patch: Partial<Pick<User, 'firstName' | 'lastName' | 'email'>>) =>
    request<{ user: User }>('PATCH', '/v1/me', patch),
  deleteMe: () => request<{ ok: true }>('DELETE', '/v1/me'),

  savedPlaces: () => request<{ places: SavedPlace[] }>('GET', '/v1/me/places'),
  saveHomeWork: (kind: 'home' | 'work', place: { address: string; lat: number; lng: number; label?: string }) =>
    request<{ place: SavedPlace }>('PUT', `/v1/me/places/${kind}`, place),
  deleteSavedPlace: (id: string) => request<{ ok: true }>('DELETE', `/v1/me/places/${id}`),

  autocomplete: (text: string, near: { lat: number; lng: number }) =>
    request<{ results: Place[] }>('GET', `/v1/places/autocomplete?${q({ q: text, lat: near.lat, lng: near.lng })}`),
  placeDetails: (id: string) => request<{ place: Place }>('GET', `/v1/places/details?${q({ id })}`),
  reverse: (p: { lat: number; lng: number }) => request<{ place: Place }>('GET', `/v1/places/reverse?${q(p)}`),
  resolveCity: (p: { lat: number; lng: number }) => request<{ city: City | null }>('GET', `/v1/cities/resolve?${q(p)}`),
  nearby: (p: { lat: number; lng: number }) => request<{ drivers: NearbyCar[] }>('GET', `/v1/drivers/nearby?${q(p)}`),
  joinWaitlist: (p: { lat: number; lng: number; cityName?: string }) => request<{ ok: true }>('POST', '/v1/waitlist', p),

  quote: (origin: Stop, destination: Stop) => request<Quote>('POST', '/v1/quotes', { origin, destination }),

  requestRide: (input: { quoteId: string; rideType: RideTypeId; paymentMethod: PaymentMethod; note?: string }) =>
    request<{ ride: Ride }>('POST', '/v1/rides', input),
  activeRide: () => request<{ ride: Ride | null }>('GET', '/v1/rides/active'),
  ride: (id: string) => request<{ ride: Ride }>('GET', `/v1/rides/${id}`),
  cancelRide: (id: string, reason?: string) => request<{ ride: Ride }>('POST', `/v1/rides/${id}/cancel`, { reason }),
  registerPushDevice: (body: { deviceId: string; token: string }) => request<{ id: string }>('POST', '/v1/push/devices', body),
  reportRide: (id: string, input: { type: 'safety' | 'payment' | 'service' | 'technical' | 'other'; note?: string }) => request<{ id: string }>('POST', `/v1/rides/${id}/report`, input),
  blockDriver: (rideId: string) => request<{ blocked: true; id: string }>('POST', `/v1/rides/${rideId}/block`),
  blocks: () => request<{ blocks: BlockedDriver[] }>('GET', '/v1/blocks'),
  unblock: (id: string) => request<{ ok: true }>('DELETE', `/v1/blocks/${id}`),
  rateRide: (id: string, input: { rating: number; tags: string[]; comment?: string; tip: number }) =>
    request<{ ride: Ride }>('POST', `/v1/rides/${id}/rate`, input),
  rides: (before?: string) =>
    request<{ rides: RideSummary[]; nextCursor: string | null }>('GET', `/v1/rides${before ? `?${q({ before })}` : ''}`),
  messages: (id: string) => request<{ messages: ChatMessage[] }>('GET', `/v1/rides/${id}/messages`),
  sendMessage: (id: string, body: string) => request<{ message: ChatMessage }>('POST', `/v1/rides/${id}/messages`, { body }),
  payWithMercadoPago: (id: string) => request<{ url: string }>('POST', `/v1/rides/${id}/pay/mercadopago`),
};
