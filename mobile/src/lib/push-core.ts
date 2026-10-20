/** Parte pura de los avisos push (sin módulos nativos): se puede probar fuera del teléfono. */
export type PushMode = 'rider' | 'driver';
export type PushData = { rideId: string; kind: string; deliveryId: string };

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Los datos vienen del servidor pero se tratan como no confiables: solo se aceptan identificadores y un tipo corto. */
export function parsePushData(raw: unknown): PushData | null {
  if (!raw || typeof raw !== 'object') return null;
  const { rideId, kind, deliveryId } = raw as Record<string, unknown>;
  if (typeof rideId !== 'string' || !UUID.test(rideId)) return null;
  if (typeof kind !== 'string' || !/^[a-z_]{1,40}$/.test(kind)) return null;
  if (typeof deliveryId !== 'string' || deliveryId.length < 1 || deliveryId.length > 100) return null;
  return { rideId, kind, deliveryId };
}

/** Dónde abrir la app al tocar un aviso. Una oferta es siempre del conductor; el resto sigue el modo en que está la app. */
export function routeFor(data: PushData, currentMode: PushMode): { pathname: string; params?: { rideId: string } } {
  const mode: PushMode = data.kind === 'offer' ? 'driver' : currentMode;
  if (data.kind === 'message') return { pathname: mode === 'driver' ? '/driver/chat' : '/chat', params: { rideId: data.rideId } };
  return { pathname: mode === 'driver' ? '/driver/home' : '/home' };
}

/** La entrega puede repetirse (al menos una vez): se recuerdan los últimos identificadores para no actuar dos veces. */
export function markSeen(id: string, seen: readonly string[], max = 50): { fresh: boolean; seen: string[] } {
  if (seen.includes(id)) return { fresh: false, seen: [...seen] };
  return { fresh: true, seen: [...seen, id].slice(-max) };
}
