import { useState } from 'preact/hooks';

import { get, query } from '../api';
import { count, daysAgo, isoDay, km, money, percent, seconds } from '../format';
import { Empty, ErrorBox, Segmented, Spinner, useAsync } from '../ui';

type RideBucket = {
  bucket: string;
  requested: number;
  states: Record<string, number>;
  canceled_by: { rider: number; driver: number; system: number };
  cancellation_rate: number | null;
  acceptance_seconds: string | null;
  pickup_seconds: string | null;
  duration_seconds: string | null;
  distance_m: string | null;
};
type Financial = { bucket: string; payment_method: string; fare_cents: string; tip_cents: string; confirmed_cents: string; rating: string | null };
type People = {
  registered_drivers: number;
  approved_drivers_now: number;
  available_drivers_now: number;
  active_drivers: number;
  online_drivers_now: number;
  new_passengers: number;
  recurring_passengers: number;
};
type MetricsResponse = { timezone: string; grain: 'day' | 'week' | 'month'; period: { from: string; to: string }; rides: RideBucket[]; financials: Financial[]; people: People };

type Range = '7' | '30' | '90';
type Grain = 'day' | 'week' | 'month';

const METHOD: Record<string, string> = { cash: 'Efectivo', mercadopago: 'Mercado Pago' };

/** Promedio ponderado por la cantidad de viajes pedidos de cada período (la API devuelve promedios por período). */
function weighted(rows: RideBucket[], pick: (r: RideBucket) => string | null) {
  let total = 0;
  let weight = 0;
  for (const r of rows) {
    const v = pick(r);
    if (v === null || v === undefined) continue;
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    total += n * r.requested;
    weight += r.requested;
  }
  return weight ? total / weight : null;
}

const label = (iso: string, grain: Grain) => {
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = grain === 'month' ? { month: 'short', timeZone: 'America/Argentina/Buenos_Aires' } : { day: '2-digit', month: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' };
  return new Intl.DateTimeFormat('es-AR', opts).format(d);
};

export function Metrics() {
  const [range, setRange] = useState<Range>('30');
  const [grain, setGrain] = useState<Grain>('week');
  const from = daysAgo(Number(range) - 1);
  const to = isoDay(new Date());
  const state = useAsync((signal) => get<MetricsResponse>(`/v1/ops/metrics${query({ from, to, grain })}`, signal), [from, to, grain]);
  const data = state.data;

  const rides = data?.rides ?? [];
  const requested = rides.reduce((s, r) => s + r.requested, 0);
  const sum = (key: string) => rides.reduce((s, r) => s + (r.states[key] ?? 0), 0);
  const completed = sum('completed');
  const canceled = sum('canceled');
  const noDrivers = sum('noDrivers');
  const byRider = rides.reduce((s, r) => s + r.canceled_by.rider, 0);
  const byDriver = rides.reduce((s, r) => s + r.canceled_by.driver, 0);
  const accept = weighted(rides, (r) => r.acceptance_seconds);
  const pickup = weighted(rides, (r) => r.pickup_seconds);
  const distance = rides.reduce((s, r) => s + (Number(r.distance_m) || 0), 0);

  const fin = data?.financials ?? [];
  const fare = fin.reduce((s, f) => s + Number(f.fare_cents), 0);
  const tips = fin.reduce((s, f) => s + Number(f.tip_cents), 0);
  const confirmed = fin.reduce((s, f) => s + Number(f.confirmed_cents), 0);
  const methods = [...new Set(fin.map((f) => f.payment_method))];
  const max = Math.max(1, ...rides.map((r) => r.requested));

  return (
    <>
      <div class="page-head">
        <div>
          <h1>Métricas</h1>
          <p>
            Datos agregados, sin nombres ni teléfonos. Hora de Argentina. Período: {from} al {to}.
          </p>
        </div>
        <div class="toolbar" style={{ margin: 0 }}>
          <Segmented<Range> label="Período" value={range} onChange={setRange} options={[{ value: '7', label: '7 días' }, { value: '30', label: '30 días' }, { value: '90', label: '90 días' }]} />
          <Segmented<Grain> label="Agrupar por" value={grain} onChange={setGrain} options={[{ value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }]} />
        </div>
      </div>

      {state.error ? <ErrorBox error={state.error} retry={state.reload} /> : null}
      {state.loading && !data ? (
        <div class="empty">
          <Spinner />
        </div>
      ) : null}

      {data ? (
        <>
          <div class="kpis">
            <div class="card kpi">
              <div class="label">Viajes pedidos</div>
              <div class="value">{count(requested)}</div>
              <div class="sub">{count(completed)} completados</div>
            </div>
            <div class="card kpi">
              <div class="label">Cancelación</div>
              <div class="value">{requested ? percent(canceled / requested) : '—'}</div>
              <div class="sub">
                {count(byRider)} pasajero · {count(byDriver)} conductor
              </div>
            </div>
            <div class="card kpi">
              <div class="label">Sin conductor</div>
              <div class="value">{count(noDrivers)}</div>
              <div class="sub">pedidos que nadie aceptó</div>
            </div>
            <div class="card kpi">
              <div class="label">Tiempo hasta aceptar</div>
              <div class="value">{seconds(accept)}</div>
              <div class="sub">llegada: {seconds(pickup)}</div>
            </div>
            <div class="card kpi">
              <div class="label">Recorrido</div>
              <div class="value">{km(distance)}</div>
              <div class="sub">viajes completados</div>
            </div>
          </div>

          <div class="two" style={{ marginBottom: 12 }}>
            <section class="card card-pad" aria-label="Pedidos por período">
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>Pedidos por {grain === 'day' ? 'día' : grain === 'week' ? 'semana' : 'mes'}</h2>
              <p class="faint">Amarillo: completados. Gris: el resto.</p>
              {rides.length ? (
                <>
                  <div class="bars" role="img" aria-label={`Pedidos por período: ${rides.map((r) => `${label(r.bucket, grain)} ${r.requested}`).join(', ')}`}>
                    {rides.map((r) => {
                      const done = r.states['completed'] ?? 0;
                      return (
                        <div class="bar" key={r.bucket} title={`${label(r.bucket, grain)}: ${r.requested} pedidos, ${done} completados`}>
                          <i class="dim" style={{ height: `${((r.requested - done) / max) * 100}%` }} />
                          <i style={{ height: `${(done / max) * 100}%` }} />
                        </div>
                      );
                    })}
                  </div>
                  <div class="bar-labels" aria-hidden="true">
                    {rides.map((r) => (
                      <span key={r.bucket}>{label(r.bucket, grain)}</span>
                    ))}
                  </div>
                </>
              ) : (
                <Empty>No hubo pedidos en este período.</Empty>
              )}
            </section>

            <section class="card card-pad" aria-label="Dinero">
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>Dinero (cálculo, no transferencias)</h2>
              <p class="faint">Tarifas de viajes completados, propinas y lo confirmado como pagado.</p>
              <dl class="dl" style={{ marginTop: 12 }}>
                <dt>Tarifas</dt>
                <dd>{money(fare)}</dd>
                <dt>Propinas</dt>
                <dd>{money(tips)}</dd>
                <dt>Confirmado</dt>
                <dd>{money(confirmed)}</dd>
                {methods.map((m) => {
                  const rows = fin.filter((f) => f.payment_method === m);
                  return (
                    <>
                      <dt key={m + 'k'}>{METHOD[m] ?? m}</dt>
                      <dd key={m + 'v'}>
                        {money(rows.reduce((s, f) => s + Number(f.fare_cents), 0))}
                        <span class="faint"> · confirmado {money(rows.reduce((s, f) => s + Number(f.confirmed_cents), 0))}</span>
                      </dd>
                    </>
                  );
                })}
              </dl>
            </section>
          </div>

          <section class="card card-pad" style={{ marginBottom: 12 }} aria-label="Personas">
            <h2 style={{ fontSize: 16, fontWeight: 800 }}>Personas</h2>
            <p class="faint">Conductores: estado actual. Pasajeros: del período.</p>
            <div class="kpis" style={{ marginTop: 12, marginBottom: 0 }}>
              <div>
                <div class="label muted">Conductores registrados</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.registered_drivers)}</div>
              </div>
              <div>
                <div class="label muted">Aprobados</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.approved_drivers_now)}</div>
              </div>
              <div>
                <div class="label muted">En línea ahora</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.online_drivers_now)}</div>
              </div>
              <div>
                <div class="label muted">Disponibles ahora</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.available_drivers_now)}</div>
              </div>
              <div>
                <div class="label muted">Con viajes en el período</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.active_drivers)}</div>
              </div>
              <div>
                <div class="label muted">Pasajeros nuevos</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.new_passengers)}</div>
              </div>
              <div>
                <div class="label muted">Pasajeros recurrentes</div>
                <div class="value" style={{ fontSize: 24, fontWeight: 800 }}>{count(data.people.recurring_passengers)}</div>
              </div>
            </div>
          </section>

          <section class="card table-wrap" aria-label="Detalle por período">
            <table>
              <thead>
                <tr>
                  <th>Período</th>
                  <th class="num">Pedidos</th>
                  <th class="num">Completados</th>
                  <th class="num">Cancelados</th>
                  <th class="num">Cancelación</th>
                  <th class="num">Aceptación</th>
                  <th class="num">Duración</th>
                  <th class="num">Distancia</th>
                </tr>
              </thead>
              <tbody>
                {rides.map((r) => (
                  <tr key={r.bucket}>
                    <td>{label(r.bucket, grain)}</td>
                    <td class="num">{count(r.requested)}</td>
                    <td class="num">{count(r.states['completed'] ?? 0)}</td>
                    <td class="num">{count(r.states['canceled'] ?? 0)}</td>
                    <td class="num">{percent(r.cancellation_rate)}</td>
                    <td class="num">{seconds(r.acceptance_seconds)}</td>
                    <td class="num">{seconds(r.duration_seconds)}</td>
                    <td class="num">{km(r.distance_m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p class="faint" style={{ marginTop: 10 }}>
            Los tiempos son promedios por período; el total es un promedio ponderado por pedidos. Definiciones exactas en docs/OPERACION.md.
          </p>
        </>
      ) : null}
    </>
  );
}
