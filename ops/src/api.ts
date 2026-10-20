const STORAGE_KEY = 'movi.ops.session';

export type Session = { token: string; api: string };

const defaultApi = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.DEV ? 'http://localhost:8788' : 'https://movi-kodo-lab.vercel.app');

export const defaults = { api: defaultApi };

/** El token vive solo en la pestaña (sessionStorage): al cerrarla hay que volver a ingresar. */
export const store = {
  get(): Session | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw) as Partial<Session>;
      return typeof value.token === 'string' && typeof value.api === 'string' ? { token: value.token, api: value.api } : null;
    } catch {
      return null;
    }
  },
  set(session: Session) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* sin almacenamiento: la sesión dura hasta recargar */
    }
    memory = session;
  },
  clear() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nada */
    }
    memory = null;
  },
};

let memory: Session | null = store.get();

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Listener = () => void;
const authListeners = new Set<Listener>();
export const onSignedOut = (fn: Listener) => {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
};

export function currentSession(): Session | null {
  return memory ?? store.get();
}

export async function call<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const session = currentSession();
  if (!session) throw new ApiError(401, 'unauthorized', 'Ingresá de nuevo.');
  let res: Response;
  try {
    res = await fetch(session.api.replace(/\/$/, '') + path, {
      method,
      signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0, 'network', 'No pudimos conectarnos con el servidor. Revisá tu conexión.');
  }
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
    if (res.status === 401) {
      store.clear();
      authListeners.forEach((fn) => fn());
    }
    throw new ApiError(res.status, err?.code ?? 'error', err?.message ?? `Error ${res.status}`);
  }
  return json as T;
}

export type GoogleLogin = { token: string; expiresIn: number; account: { id: string; role: Role } };

/** Cambia el token de Google (con su nonce) por una sesión corta de operador. No lleva Authorization. */
export async function loginWithGoogle(api: string, idToken: string, nonce: string): Promise<GoogleLogin> {
  let res: Response;
  try {
    res = await fetch((api.endsWith('/') ? api.slice(0, -1) : api) + '/v1/ops/auth/social', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'google', idToken, nonce }),
    });
  } catch {
    throw new ApiError(0, 'network', 'No pudimos conectarnos con el servidor. Revisá tu conexión.');
  }
  const json = (await res.json().catch(() => null)) as (GoogleLogin & { error?: { code?: string; message?: string } }) | null;
  if (!res.ok || !json?.token) {
    const notThere = res.status === 404 || res.status === 503 || (res.status === 401 && json?.error?.code === 'unauthorized');
    const message = res.status === 403 ? 'Esta cuenta de Google no está autorizada para operación.' : notThere ? 'El servidor todavía no tiene habilitado el ingreso de operadores.' : (json?.error?.message ?? 'No pudimos ingresar. Probá de nuevo.');
    throw new ApiError(res.status, json?.error?.code ?? 'error', message);
  }
  return json;
}

export const get = <T>(path: string, signal?: AbortSignal) => call<T>('GET', path, undefined, signal);
export const post = <T>(path: string, body?: unknown) => call<T>('POST', path, body ?? {});
export const patch = <T>(path: string, body?: unknown) => call<T>('PATCH', path, body ?? {});

export const query = (params: Record<string, string | number | undefined | null>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Algo salió mal.');

// ---------- Tipos del contrato (docs/API-OPERACION.md) ----------
export type Role = 'viewer' | 'reviewer' | 'admin';
export type DriverStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type DriverAccount = {
  /** Cuenta de conductor (decisiones y documentos). */
  id: string;
  /** Conductor (viajes y liquidaciones); null mientras no completó el perfil. */
  driver_id: string | null;
  status: DriverStatus;
  created_at: string;
  review_reason_code: string | null;
  review_reason_text: string | null;
  reviewed_at: string | null;
  first_name: string | null;
  last_name: string | null;
  ride_type: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_color: string | null;
  plate: string | null;
  contact_phone: string | null;
  contact_phone_verified: boolean;
  providers: string[];
  sms_login: boolean;
  last_active_at: string | null;
};

export type Paged<K extends string, T> = { [P in K]: T[] } & { nextCursor: string | null };
