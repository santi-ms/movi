import { Hono } from 'hono';

import { env } from '../env.js';

/** Configuración pública de la app (sin sesión): versión mínima exigida, última disponible y dónde actualizar. */
export const appConfig = new Hono();

appConfig.get('/config', (c) =>
  c.json({
    minVersion: env.appMinVersion || null,
    latestVersion: env.appLatestVersion || null,
    storeUrl: env.appStoreUrl || null,
  }),
);
