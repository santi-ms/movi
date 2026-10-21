import { useState } from 'preact/hooks';

import { get } from '../api';
import { count, when } from '../format';
import { Badge, Empty, ErrorBox, Segmented, Spinner, useAsync } from '../ui';

type Group = {
  fingerprint: string;
  kind: string;
  mode: 'rider' | 'driver' | 'unknown';
  platform: string;
  message: string;
  stack: string | null;
  appVersion: string | null;
  route: string | null;
  count: number;
  fatal: boolean;
  firstAt: string;
  lastAt: string;
};

const KIND: Record<string, string> = {
  js_error: 'Error de la app',
  render_error: 'Pantalla rota',
  unhandled_rejection: 'Promesa sin atender',
  other: 'Otro',
};
const MODE: Record<string, string> = { rider: 'Pasajero', driver: 'Conductor', unknown: '—' };
type Days = '1' | '7' | '30';

/** Errores de JavaScript que mandan las apps (sin datos personales). Los cuelgues nativos están en App Store Connect. */
export function AppErrors() {
  const [days, setDays] = useState<Days>('7');
  const list = useAsync((signal) => get<{ days: number; items: Group[] }>(`/v1/ops/client-errors?days=${days}`, signal), [days]);
  const items = list.data?.items ?? [];
  return (
    <>
      <div class="page-head">
        <div>
          <h1>Errores de la app</h1>
          <p>
            Lo que se rompió en los teléfonos, agrupado: el mismo error cuenta una vez. No incluye usuarios ni datos personales. Los cuelgues nativos de iOS los reporta Apple en App Store Connect →
            Fallas.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Segmented
            label="Período"
            value={days}
            options={[
              { value: '1', label: '24 h' },
              { value: '7', label: '7 días' },
              { value: '30', label: '30 días' },
            ]}
            onChange={setDays}
          />
          <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
            Actualizar
          </button>
        </div>
      </div>
      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}
      {list.loading && !list.data ? <Spinner /> : null}
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Último</th>
              <th>Tipo</th>
              <th>Modo</th>
              <th>Versión</th>
              <th>Veces</th>
              <th>Qué pasó</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.fingerprint + e.mode + e.platform}>
                <td style={{ whiteSpace: 'nowrap' }}>{when(e.lastAt)}</td>
                <td>
                  {KIND[e.kind] ?? e.kind} {e.fatal ? <Badge tone="bad">Cerró la app</Badge> : null}
                </td>
                <td>
                  {MODE[e.mode]} <span class="muted">{e.platform}</span>
                </td>
                <td class="mono">{e.appVersion ?? '—'}</td>
                <td>{count(e.count)}</td>
                <td>
                  <details>
                    <summary>{e.message.length > 110 ? `${e.message.slice(0, 110)}…` : e.message}</summary>
                    <p class="muted">
                      Pantalla: <span class="mono">{e.route ?? '—'}</span> · Primera vez: {when(e.firstAt)}
                    </p>
                    {e.stack ? <pre class="mono" style={{ whiteSpace: 'pre-wrap', maxWidth: 640 }}>{e.stack}</pre> : null}
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !items.length && !list.error ? <Empty>No hay errores en este período. Eso es buena noticia.</Empty> : null}
      </div>
    </>
  );
}
