import type { QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { config } from '@/config';
import { api as driverApi } from '@/driver/lib/api';
import { useSession as useDriverSession } from '@/driver/store/session';
import { appVersion } from '@/lib/app-info';
import { isOlder } from '@/lib/app-version';
import { api } from '@/lib/api';
import { setConnectionProbe, useAppStatus } from '@/store/app-status';
import { useSession } from '@/store/session';

type PublicConfig = { minVersion?: string | null; latestVersion?: string | null; storeUrl?: string | null };

async function fetchWithTimeout(path: string, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(`${config.apiUrl}${path}`, { headers: { Accept: 'application/json' }, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pregunta a la API qué versión mínima exige y marca si esta app es más vieja. Es una consulta pública (no lleva sesión). Si no se
 * puede consultar no se bloquea nada: una pantalla de actualización por una falla de red sería peor que la falla.
 */
export async function refreshAppConfig(): Promise<void> {
  try {
    const res = await fetchWithTimeout('/v1/app/config', 8000);
    if (!res.ok) return;
    const data = (await res.json()) as PublicConfig;
    const status = useAppStatus.getState();
    if (isOlder(appVersion, data.minVersion)) status.requireUpdate({ minVersion: data.minVersion ?? null, storeUrl: data.storeUrl || config.appStoreUrl || null });
    else status.clearUpdate();
    status.setOffline(false);
  } catch {
    /* sin conexión: lo muestra el aviso de conexión cuando falle una consulta de la app */
  }
}

/** ¿Hay conexión con la API ahora? Actualiza el aviso y, si volvió, refresca lo que se está mostrando. */
export async function probeConnection(queryClient?: QueryClient): Promise<boolean> {
  try {
    const res = await fetchWithTimeout('/health', 5000);
    if (!res.ok && res.status >= 500) return false;
    const wasOffline = useAppStatus.getState().offline;
    useAppStatus.getState().setOffline(false);
    if (wasOffline) void queryClient?.invalidateQueries();
    return true;
  } catch {
    return false;
  }
}

let probing = false;

/** Después de una consulta fallida: si tampoco responde la consulta de salud, no hay conexión. */
async function confirmOffline() {
  if (probing) return;
  probing = true;
  try {
    if (!(await probeConnection())) useAppStatus.getState().setOffline(true);
  } finally {
    probing = false;
  }
}

setConnectionProbe(() => void confirmOffline());

const RECHECK_MS = 5 * 60 * 1000;
const PROBE_MS = 4000;

/**
 * Vigila la conexión y la versión mientras la app está abierta: comprueba la versión al abrir y al volver a la app, detecta una
 * sesión vencida al volver a la app (en lugar de enterarse al apretar un botón) y, sin conexión, vuelve a intentar cada pocos segundos.
 */
export function useAppHealth(queryClient: QueryClient) {
  const offline = useAppStatus((s) => s.offline);
  const update = useAppStatus((s) => s.update);

  // Un 426 sin detalles (la API exigió actualizar antes de conocer la configuración): se pide la versión mínima y el enlace.
  useEffect(() => {
    if (update && !update.minVersion) void refreshAppConfig();
  }, [update]);

  useEffect(() => {
    let last = 0;
    const check = () => {
      if (Date.now() - last < RECHECK_MS) return;
      last = Date.now();
      void refreshAppConfig();
      // Una consulta con la sesión de cada modo: si venció, la capa de red cierra la sesión y avisa.
      if (useSession.getState().token) void api.me().catch(() => {});
      if (useDriverSession.getState().token) void driverApi.me().catch(() => {});
    };
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!offline) return;
    const timer = setInterval(() => void probeConnection(queryClient), PROBE_MS);
    return () => clearInterval(timer);
  }, [offline, queryClient]);
}
