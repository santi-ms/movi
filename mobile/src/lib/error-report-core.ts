/**
 * Parte pura del reporte de errores de la app (sin React Native ni red), para probarla con node: arma el cuerpo que espera
 * `POST /v1/client-errors` y limita cuántos avisos puede mandar una misma sesión de la app.
 */
export type ErrorKind = 'js_error' | 'render_error' | 'unhandled_rejection' | 'other';

export type ReportContext = { route: string; platform: string; appVersion: string };

export type ErrorReportBody = {
  kind: ErrorKind;
  fatal: boolean;
  message: string;
  stack?: string;
  route?: string;
  mode: 'rider' | 'driver' | 'unknown';
  platform: 'ios' | 'android' | 'web' | 'unknown';
  appVersion?: string;
};

/** Los errores de la API (red, 4xx) ya los conoce el servidor: se descartan para no hacer ruido. */
export const isApiError = (e: unknown) => typeof e === 'object' && e !== null && typeof (e as { status?: unknown }).status === 'number';

export function buildReport(error: unknown, kind: ErrorKind, fatal: boolean, ctx: ReportContext): ErrorReportBody {
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Error desconocido');
  const route = ctx.route.slice(0, 200);
  return {
    kind,
    fatal,
    message: (err.message || err.name || 'Error').slice(0, 900),
    stack: err.stack?.slice(0, 7500),
    route: route || undefined,
    mode: route.startsWith('/driver') ? 'driver' : route ? 'rider' : 'unknown',
    platform: ctx.platform === 'ios' || ctx.platform === 'android' || ctx.platform === 'web' ? ctx.platform : 'unknown',
    appVersion: /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ctx.appVersion) ? ctx.appVersion : undefined,
  };
}

/** Tope por sesión de la app: un error que se repite en bucle no inunda la red ni la API. */
export class ReportLimiter {
  private seen = new Map<string, number>();
  private total = 0;
  constructor(
    private maxPerError = 3,
    private maxTotal = 25,
  ) {}

  allow(body: Pick<ErrorReportBody, 'kind' | 'message'>): boolean {
    const key = body.kind + body.message.slice(0, 120);
    const count = this.seen.get(key) ?? 0;
    if (count >= this.maxPerError || this.total >= this.maxTotal) return false;
    this.seen.set(key, count + 1);
    this.total += 1;
    return true;
  }
}
