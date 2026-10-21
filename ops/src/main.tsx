import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { get, onSignedOut, post, store, type Role } from './api';
import { Login } from './Login';
import './styles.css';
import { Spinner, Toaster } from './ui';
import { AppErrors } from './views/AppErrors';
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
  { path: '/errores', label: 'Errores de la app', render: () => <AppErrors /> },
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
