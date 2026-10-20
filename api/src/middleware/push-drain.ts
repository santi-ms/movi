import { waitUntil } from '@vercel/functions';
import type { MiddlewareHandler } from 'hono';

import { env } from '../env.js';
import { drainPush, drainPushReceipts, ExpoPushProvider, type PushProvider } from '../services/push.js';

/**
 * Entrega de avisos push sin tareas programadas: después de responder una solicitud de viajes o del conductor se vacía la
 * bandeja de salida (los avisos ya se guardan junto con cada evento). Apagado por defecto (PUSH_DELIVERY_ENABLED). Como mucho
 * una entrega por segundo por instancia; la bandeja usa reservas con SKIP LOCKED, así que varias instancias no duplican.
 */
let provider: PushProvider | null = null;
let lastDrain = 0;
let lastReceipts = 0;

export function setPushProviderForTests(p: PushProvider | null) {
  if (env.mode !== 'test' || env.hosted) throw new Error('El proveedor de push simulado solo existe en pruebas locales');
  provider = p;
  lastDrain = 0;
  lastReceipts = 0;
}

const current = (): PushProvider => (provider ??= new ExpoPushProvider((...args) => globalThis.fetch(...args)));

export const pushDrain: MiddlewareHandler = async (c, next) => {
  await next();
  if (!env.pushDeliveryEnabled || c.res.status >= 500) return;
  const now = Date.now();
  if (now - lastDrain < 1000) return;
  lastDrain = now;
  const job = (async () => {
    try {
      await drainPush(current());
      if (Date.now() - lastReceipts > 60_000) {
        lastReceipts = Date.now();
        await drainPushReceipts(current());
      }
    } catch {
      console.warn(JSON.stringify({ event: 'push_drain_failed' }));
    }
  })();
  waitUntil(job);
};
