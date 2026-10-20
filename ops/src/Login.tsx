import { useEffect, useRef, useState } from 'preact/hooks';

import { defaults, errorText, get, loginWithGoogle, store, type Role } from './api';
import { Spinner } from './ui';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
/** El token pegado a mano es solo para desarrollo y pruebas locales; en la build publicada solo se entra con Google. */
const ALLOW_TOKEN = import.meta.env.DEV || import.meta.env.VITE_ALLOW_TOKEN_LOGIN === 'true';

type GoogleId = {
  initialize: (config: { client_id: string; nonce: string; callback: (res: { credential?: string }) => void; ux_mode?: 'popup'; auto_select?: boolean; use_fedcm_for_prompt?: boolean }) => void;
  renderButton: (el: HTMLElement, options: Record<string, string | number>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let googleScript: Promise<void> | null = null;
function loadGoogle(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  googleScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      googleScript = null;
      reject(new Error('No pudimos cargar el ingreso de Google. Revisá tu conexión o un bloqueador de contenido.'));
    };
    document.head.appendChild(s);
  });
  return googleScript;
}

/** Texto aleatorio de un solo uso: Google lo copia dentro del token y la API comprueba que coincida. */
function randomNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function Login({ onDone, expired }: { onDone: (role: Role) => void; expired: boolean }) {
  const [api, setApi] = useState(store.get()?.api ?? defaults.api);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const button = useRef<HTMLDivElement>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let alive = true;
    loadGoogle()
      .then(() => {
        if (!alive || !button.current || !window.google) return;
        const nonce = randomNonce();
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce,
          ux_mode: 'popup',
          auto_select: false,
          callback: async (res) => {
            if (!res.credential) {
              setError('Google no devolvió la cuenta. Probá de nuevo.');
              return;
            }
            setBusy(true);
            setError(null);
            try {
              const session = await loginWithGoogle(apiRef.current.trim(), res.credential, nonce);
              store.set({ token: session.token, api: apiRef.current.trim() });
              onDone(session.account.role);
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          },
        });
        window.google.accounts.id.renderButton(button.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: 'es', width: 320 });
      })
      .catch((err) => alive && setError(errorText(err)));
    return () => {
      alive = false;
    };
  }, []);

  const submitToken = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    store.set({ token: token.trim(), api: api.trim() });
    try {
      const me = await get<{ account: { role: Role } }>('/v1/ops/me');
      onDone(me.account.role);
    } catch (err) {
      store.clear();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main class="login">
      <div class="card">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 18V7l8 7 8-7v11" />
            </svg>
          </span>
          <span>
            MOVI
            <small>Operación</small>
          </span>
        </div>
        <div>
          <h1>Ingresar</h1>
          <p class="muted" style={{ marginTop: 4 }}>
            Panel interno. Solo para el equipo de MOVI.
          </p>
        </div>
        {expired ? <div class="alert warn">Tu sesión venció. Ingresá de nuevo.</div> : null}
        {error ? <div class="alert" role="alert">{error}</div> : null}

        {GOOGLE_CLIENT_ID ? (
          <div style={{ display: 'grid', gap: 10, justifyItems: 'start' }}>
            <div ref={button} aria-label="Continuar con Google" style={{ minHeight: 44 }} />
            {busy ? (
              <span class="muted">
                <Spinner /> Verificando tu cuenta…
              </span>
            ) : null}
            <p class="faint">Entrás con tu cuenta de Google, la misma que el equipo autorizó. La sesión dura una hora.</p>
          </div>
        ) : !ALLOW_TOKEN ? (
          <div class="alert warn">El ingreso con Google todavía no está configurado en este panel.</div>
        ) : null}

        {ALLOW_TOKEN ? (
          <form onSubmit={submitToken} style={{ display: 'grid', gap: 14, paddingTop: GOOGLE_CLIENT_ID ? 14 : 0, borderTop: GOOGLE_CLIENT_ID ? '1px solid var(--line)' : 'none' }}>
            {GOOGLE_CLIENT_ID ? <strong class="muted">Solo desarrollo: token de operador</strong> : null}
            <label class="field">
              <span>Servidor</span>
              <input class="input" value={api} onInput={(e) => setApi((e.target as HTMLInputElement).value)} inputMode="url" autocomplete="off" required />
            </label>
            <label class="field">
              <span>Token de operador</span>
              <input class="input mono" type="password" value={token} onInput={(e) => setToken((e.target as HTMLInputElement).value)} autocomplete="off" required data-autofocus />
              <small>Sesión de operación vigente. No lo compartas ni lo pegues en chats.</small>
            </label>
            <button class="btn yellow" type="submit" disabled={busy || !token.trim()}>
              {busy ? <Spinner /> : null} Ingresar
            </button>
          </form>
        ) : null}
      </div>
    </main>
  );
}
