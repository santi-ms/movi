import { Platform } from 'react-native';

import { config } from '@/config';
import { appHeaders, appVersion } from '@/lib/app-info';
import { buildReport, isApiError, ReportLimiter, type ErrorKind } from '@/lib/error-report-core';

/**
 * Avisa a la API cuando la app se rompe en un teléfono (docs/ERRORES.md). Solo manda: tipo, mensaje, pila, pantalla
 * (sin ids), modo, plataforma y versión. Nunca sesión, usuario ni dispositivo, y la API vuelve a limpiar el texto.
 * Los cuelgues nativos los reporta Apple en App Store Connect. Un reporte jamás debe romper ni demorar la app.
 */
export type { ErrorKind };

let route = '';
/** Pantalla actual (la actualiza el layout raíz), para ubicar dónde pasó. */
export const setCurrentRoute = (pathname: string) => {
  route = pathname;
};

const limiter = new ReportLimiter();

export function reportError(error: unknown, kind: ErrorKind = 'js_error', fatal = false) {
  if (!config.reportErrors || (kind !== 'render_error' && isApiError(error))) return;
  try {
    const body = buildReport(error, kind, fatal, { route, platform: Platform.OS, appVersion });
    if (!limiter.allow(body)) return;
    void fetch(`${config.apiUrl}/v1/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...appHeaders },
      body: JSON.stringify(body),
    }).catch(() => {});
  } catch {
    // Un reporte nunca puede romper la app.
  }
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type Hermes = { enablePromiseRejectionTracker?: (options: { allRejections: boolean; onUnhandled: (id: number, error: unknown) => void }) => void };

/** Engancha los errores de JavaScript sin atrapar y las promesas rechazadas sin atender. Se llama una vez al cargar la app. */
export function installErrorReporting() {
  if (!config.reportErrors) return;
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler: () => GlobalHandler; setGlobalHandler: (h: GlobalHandler) => void } }).ErrorUtils;
  if (utils) {
    const previous = utils.getGlobalHandler();
    utils.setGlobalHandler((error, isFatal) => {
      reportError(error, 'js_error', Boolean(isFatal));
      previous(error, isFatal);
    });
  }
  try {
    (globalThis as { HermesInternal?: Hermes }).HermesInternal?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id, error) => reportError(error, 'unhandled_rejection'),
    });
  } catch {
    // Sin Hermes (web) no hay seguimiento de promesas: se sigue con el resto.
  }
}
