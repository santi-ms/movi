import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { defaults, errorText, get, onSignedOut, post, store, type Role } from './api';
import './styles.css';
import { Spinner, Toaster } from './ui';
import { Audit } from './views/Audit';
import { Drivers } from './views/Drivers';
import { Incidents } from './views/Incidents';
import { Metrics } from './views/Metrics';
import { Rides } from './views/Rides';
import { Settlements } from './views/Settlements';

type Me = { account: { id: string; role: Role } };

const ROLE_LABEL: Record<Role, string> = { viewer: 'Solo lectura', reviewer: 'Revisor', admin: 'Administrador' };

type Route = { path: string; label: string; admin?: boolean; render: (role: Role) => preact.JSX.Element };

const routes: Route[] = [
  { path: '/conductores', label: 'Conductores', render: (role) => <Drivers role={role} /> },
  { path: '/viajes', label: 'Viajes', render: (role) => <Rides role={role} /> },
  { path: '/incidentes', label: 'Incidentes', render: (role) => <Incidents role={role} /> },
  { path: '/metricas', label: 'Métricas', render: () => <Metrics /> },
  { path: '/liquidacion', label: 'Liquidación', admin: true, render: () => <Settlements /> },
  { path: '/auditoria', label: 'Auditoría', admin: true, render: () => <Audit /> },
];

function useHashPath() {
  const read = () => (location.hash.replace(/^#/, '') || '/conductores').split('?')[0]!;
  const [path, setPath] = useState(read);
  useEffect(() => {
    const on = () => setPath(read());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return path;
}

function Login({ onDone, expired }: { onDone: (role: Role) => void; expired: boolean }) {
  const [api, setApi] = useState(store.get()?.api ?? defaults.api);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    store.set({ token: token.trim(), api: api.trim() });
    try {
      const me = await get<Me>('/v1/ops/me');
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
      <form class="card" onSubmit={submit}>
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
        <p class="faint">El ingreso con Google para operadores se habilita cuando Santino apruebe el alta de operadores en producción.</p>
      </form>
    </main>
  );
}

function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [checking, setChecking] = useState(Boolean(store.get()));
  const [expired, setExpired] = useState(false);
  const path = useHashPath();

  useEffect(() => {
    const off = onSignedOut(() => {
      setRole(null);
      setExpired(true);
    });
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    if (!store.get()) return;
    get<Me>('/v1/ops/me')
      .then((me) => setRole(me.account.role))
      .catch(() => store.clear())
      .finally(() => setChecking(false));
  }, []);

  const logout = async () => {
    try {
      await post('/v1/ops/logout');
    } catch {
      /* si ya venció, igual se cierra acá */
    }
    store.clear();
    setRole(null);
    setExpired(false);
  };

  if (checking) {
    return (
      <div class="login">
        <Spinner />
      </div>
    );
  }

  if (!role) {
    return (
      <>
        <Login
          expired={expired}
          onDone={(r) => {
            setExpired(false);
            setRole(r);
            if (!location.hash) location.hash = '/conductores';
          }}
        />
        <Toaster />
      </>
    );
  }

  const visible = routes.filter((r) => !r.admin || role === 'admin');
  const current = visible.find((r) => path.startsWith(r.path)) ?? visible[0]!;

  return (
    <div class="shell">
      <aside class="side">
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
        <nav class="nav" aria-label="Secciones">
          {visible.map((r) => (
            <a key={r.path} href={`#${r.path}`} aria-current={r.path === current.path ? 'page' : undefined}>
              {r.label}
            </a>
          ))}
        </nav>
        <div class="side-foot">
          <div>
            <strong>{ROLE_LABEL[role]}</strong>
            <div class="faint">{store.get()?.api.replace(/^https?:\/\//, '')}</div>
          </div>
          <button class="btn secondary small" onClick={logout}>
            Salir
          </button>
        </div>
      </aside>
      <main class="main" id="contenido">
        {current.render(role)}
      </main>
      <Toaster />
    </div>
  );
}

render(<App />, document.getElementById('app')!);
