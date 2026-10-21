import { Hono } from 'hono';

import { ApiError } from '../lib/errors.js';
import { currentAccount, operationalDriverId, requireDriverAuth, type DriverEnv } from '../middleware/driverAuth.js';
import { disconnectMp, finishOAuth, mpStatus, startOAuth } from '../services/mp-marketplace.js';
import { consumeLimits, privateScope } from '../services/usage.js';

/** Vuelta de Mercado Pago después de que el conductor autoriza (se abre en el navegador, sin sesión: el `state` lo ata a su cuenta). */
export const mpPublic = new Hono();

const page = (ok: boolean, message: string) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MOVI · Mercado Pago</title></head>` +
  `<body><h1>${ok ? 'Mercado Pago conectado' : 'No pudimos conectar Mercado Pago'}</h1><p>${message}</p><p><a href="movi://mp/${ok ? 'conectado' : 'error'}">Volver a MOVI</a></p></body></html>`;

mpPublic.get('/oauth/callback', async (c) => {
  const code = c.req.query('code') ?? '';
  const state = c.req.query('state') ?? '';
  if (c.req.query('error') || !/^[A-Za-z0-9_-]{8,300}$/.test(code) || !/^[A-Za-z0-9_-]{20,64}$/.test(state)) {
    return c.html(page(false, 'La autorización no se completó. Volvé a la app y probá de nuevo.'), 400);
  }
  try {
    await finishOAuth(code, state);
    return c.html(page(true, 'Ya podés volver a la app: los viajes que se paguen con Mercado Pago te van a llegar a tu cuenta.'));
  } catch (e) {
    if (e instanceof ApiError) return c.html(page(false, e.message), e.status as 400 | 409 | 501 | 502);
    throw e;
  }
});

/** Conexión de Mercado Pago del conductor (cuenta aprobada). */
export const driverMp = new Hono<DriverEnv>();
driverMp.use(requireDriverAuth);

driverMp.get('/status', async (c) => {
  const account = currentAccount(c);
  return c.json(await mpStatus(account.id));
});

driverMp.post('/oauth/url', async (c) => {
  const account = currentAccount(c);
  operationalDriverId(account);
  await consumeLimits([{ key: privateScope('mp:oauth', account.id), seconds: 3600, maximum: 10 }]);
  return c.json(await startOAuth(account.id));
});

driverMp.delete('/', async (c) => {
  const account = currentAccount(c);
  await disconnectMp(account.id);
  return c.json({ ok: true });
});
