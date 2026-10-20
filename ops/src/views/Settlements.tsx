import { useState } from 'preact/hooks';

import { call, currentSession, errorText, get, post, type DriverAccount } from '../api';
import { count, day, money, shortId, when } from '../format';
import { Badge, Dialog, Drawer, Empty, ErrorBox, Field, LoadMore, Segmented, Spinner, toast, useAsync, usePaged } from '../ui';

type Totals = { trips: number; fareCents: number; tipCents: number; cashCents: number; mercadopagoCents: number; commissionCents: number; balanceCents: number };
type Item = { rideId: string; fareCents: number; tipCents: number; paidCents: number; paymentMethod: string; paymentStatus: string; commissionBps: number | null; commissionCents: number };
type Period = {
  id: string;
  driver_id: string;
  starts_at: string;
  ends_at: string;
  state: 'draft' | 'closed' | 'adjusted';
  snapshot: { totals?: Totals; items?: Item[] } | null;
  checksum: string | null;
  closed_at: string | null;
  created_at: string;
};
type Detail = Period & { adjustments: { id: string; amount_cents: string; reason: string; created_at: string }[]; adjustmentCents: number; balanceCents: number };
type Rule = { id: string; effective_at: string; commission_bps: number; created_at: string };

const STATE: Record<string, string> = { draft: 'Borrador', closed: 'Cerrado', adjusted: 'Ajustado' };
const STATE_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'info'> = { draft: 'warn', closed: 'ok', adjusted: 'info' };
const METHOD: Record<string, string> = { cash: 'Efectivo', mercadopago: 'Mercado Pago' };

/** Los períodos van de medianoche a medianoche en Argentina (UTC-3, sin horario de verano). */
const midnight = (isoDate: string) => `${isoDate}T00:00:00-03:00`;
const pct = (bps: number) => `${(bps / 100).toFixed(2).replace('.', ',')} %`;

export function Settlements() {
  const [tab, setTab] = useState<'periods' | 'rules'>('periods');
  return (
    <>
      <div class="page-head">
        <div>
          <h1>Liquidación</h1>
          <p>Cálculo de lo que corresponde a cada conductor. Solo calcula y exporta: no mueve plata.</p>
        </div>
        <Segmented label="Sección" value={tab} onChange={setTab} options={[{ value: 'periods', label: 'Períodos' }, { value: 'rules', label: 'Reglas de comisión' }]} />
      </div>
      {tab === 'periods' ? <Periods /> : <Rules />}
    </>
  );
}

// ---------- Períodos ----------
function Periods() {
  const [driver, setDriver] = useState('');
  const validDriver = /^[0-9a-f-]{36}$/i.test(driver.trim());
  const list = usePaged<'items', Period>('/v1/ops/settlements', 'items', { driverId: validDriver ? driver.trim() : undefined });
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <div class="toolbar">
        <input class="input mono grow" style={{ maxWidth: 420 }} placeholder="Filtrar por identificador del conductor (opcional)" value={driver} onInput={(e) => setDriver((e.target as HTMLInputElement).value)} aria-label="Identificador del conductor" />
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
        <button class="btn yellow" onClick={() => setCreating(true)}>
          Nuevo período
        </button>
      </div>
      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Conductor</th>
              <th>Período</th>
              <th>Estado</th>
              <th class="num">Viajes</th>
              <th class="num">Comisión</th>
              <th class="num">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((p) => {
              const t = p.snapshot?.totals;
              return (
                <tr key={p.id} class="click" tabIndex={0} onClick={() => setOpen(p.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(p.id))}>
                  <td class="mono">{shortId(p.driver_id)}</td>
                  <td>
                    {day(p.starts_at)} → {day(p.ends_at)}
                  </td>
                  <td>
                    <Badge tone={STATE_TONE[p.state]}>{STATE[p.state] ?? p.state}</Badge>
                  </td>
                  <td class="num">{t ? count(t.trips) : '—'}</td>
                  <td class="num">{t ? money(t.commissionCents) : '—'}</td>
                  <td class="num">{t ? money(t.balanceCents) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>Todavía no hay períodos de liquidación.</Empty> : null}
        <LoadMore state={list} />
      </div>
      {open ? (
        <PeriodDrawer
          id={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            list.reload();
          }}
        />
      ) : null}
      {creating ? (
        <NewPeriod
          onClose={() => setCreating(false)}
          onDone={(id) => {
            setCreating(false);
            list.reload();
            setOpen(id);
          }}
        />
      ) : null}
    </>
  );
}

function NewPeriod({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const drivers = useAsync((signal) => get<{ accounts: (DriverAccount & { driver_id?: string | null })[] }>('/v1/ops/drivers?status=approved&limit=100', signal), []);
  const [driverId, setDriverId] = useState('');
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const withIds = (drivers.data?.accounts ?? []).filter((a) => a.driver_id);
  const missingIds = Boolean(drivers.data?.accounts.length) && !withIds.length;

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await post<{ id: string }>('/v1/ops/settlements', { driverId: driverId.trim(), startsAt: midnight(starts), endsAt: ends ? midnight(ends) : undefined });
      toast('Período creado como borrador.');
      onDone(res.id);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Nuevo período de liquidación" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        {withIds.length ? (
          <Field label="Conductor">
            <select class="select" value={driverId} onChange={(e) => setDriverId((e.target as HTMLSelectElement).value)} data-autofocus required>
              <option value="">Elegí un conductor</option>
              {withIds.map((a) => (
                <option key={a.driver_id!} value={a.driver_id!}>
                  {[a.first_name, a.last_name].filter(Boolean).join(' ')} · {a.plate}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Identificador del conductor" hint={missingIds ? 'La lista de conductores todavía no trae este identificador: pegalo a mano (es el driver_id de sus viajes).' : undefined}>
            <input class="input mono" value={driverId} onInput={(e) => setDriverId((e.target as HTMLInputElement).value)} required data-autofocus />
          </Field>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Desde (00:00, hora de Argentina)">
            <input class="input" type="date" value={starts} onInput={(e) => setStarts((e.target as HTMLInputElement).value)} required />
          </Field>
          <Field label="Hasta (sin incluir)" hint="Vacío: 7 días. Máximo 32.">
            <input class="input" type="date" value={ends} onInput={(e) => setEnds((e.target as HTMLInputElement).value)} />
          </Field>
        </div>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button class="btn yellow" type="submit" disabled={busy || !driverId.trim() || !starts}>
            {busy ? <Spinner /> : null} Crear borrador
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function PeriodDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const detail = useAsync((signal) => get<Detail>(`/v1/ops/settlements/${id}`, signal), [id]);
  const [closing, setClosing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const d = detail.data;
  const t = d?.snapshot?.totals;
  const items = d?.snapshot?.items ?? [];

  const doClose = async () => {
    setClosing(true);
    try {
      await post(`/v1/ops/settlements/${id}/close`);
      toast('Período cerrado. El cálculo ya no se puede cambiar.');
      detail.reload();
      onChanged();
    } catch (err) {
      toast(errorText(err), 'bad');
    } finally {
      setClosing(false);
    }
  };

  const exportCsv = async () => {
    const session = currentSession();
    if (!session) return;
    setExporting(true);
    try {
      const res = await fetch(`${session.api.replace(/\/$/, '')}/v1/ops/settlements/${id}/export`, { headers: { authorization: `Bearer ${session.token}` } });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(j?.error?.message ?? `Error ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `liquidacion-${id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(errorText(err), 'bad');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Drawer title={d ? `${day(d.starts_at)} → ${day(d.ends_at)}` : 'Período'} subtitle={d ? <Badge tone={STATE_TONE[d.state]}>{STATE[d.state] ?? d.state}</Badge> : undefined} onClose={onClose}>
      {detail.loading && !d ? <Spinner /> : null}
      {detail.error ? <ErrorBox error={detail.error} retry={detail.reload} /> : null}
      {d ? (
        <>
          <section>
            <h3>Resumen</h3>
            {d.state === 'draft' ? (
              <div class="alert info">Borrador: el cálculo se arma recién al cerrar el período, cuando ya terminó y hay una regla de comisión vigente.</div>
            ) : (
              <dl class="dl">
                <dt>Viajes</dt>
                <dd>{count(t?.trips)}</dd>
                <dt>Tarifas</dt>
                <dd>{money(t?.fareCents)}</dd>
                <dt>Propinas</dt>
                <dd>{money(t?.tipCents)}</dd>
                <dt>Cobrado en efectivo</dt>
                <dd>{money(t?.cashCents)}</dd>
                <dt>Cobrado por Mercado Pago</dt>
                <dd>{money(t?.mercadopagoCents)}</dd>
                <dt>Comisión de MOVI</dt>
                <dd>{money(t?.commissionCents)}</dd>
                <dt>Saldo del cálculo</dt>
                <dd>{money(t?.balanceCents)}</dd>
                <dt>Ajustes</dt>
                <dd>{money(d.adjustmentCents)}</dd>
                <dt>
                  <strong>Saldo final</strong>
                </dt>
                <dd>
                  <strong>{money(d.balanceCents)}</strong> <span class="faint">{d.balanceCents >= 0 ? 'a favor del conductor' : 'a favor de MOVI'}</span>
                </dd>
                <dt>Control</dt>
                <dd class="mono faint">{d.checksum ? d.checksum.slice(0, 16) + '…' : '—'}</dd>
                <dt>Cerrado</dt>
                <dd>{when(d.closed_at)}</dd>
              </dl>
            )}
          </section>

          {items.length ? (
            <section>
              <h3>Viajes del período</h3>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Viaje</th>
                      <th>Medio</th>
                      <th class="num">Tarifa</th>
                      <th class="num">Comisión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.rideId}>
                        <td class="mono">{shortId(i.rideId)}</td>
                        <td>
                          {METHOD[i.paymentMethod] ?? i.paymentMethod}
                          {i.paymentStatus !== 'paid' ? <span class="faint"> · {i.paymentStatus}</span> : null}
                        </td>
                        <td class="num">{money(i.fareCents)}</td>
                        <td class="num">
                          {money(i.commissionCents)}
                          {i.commissionBps !== null ? <span class="faint"> ({pct(i.commissionBps)})</span> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {d.adjustments.length ? (
            <section>
              <h3>Ajustes manuales</h3>
              <ul class="timeline">
                {d.adjustments.map((a) => (
                  <li key={a.id}>
                    <span class="faint">{when(a.created_at)}</span>
                    <span>
                      <strong>{money(a.amount_cents)}</strong> · {a.reason}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h3>Acciones</h3>
            <div class="actions" style={{ justifyContent: 'flex-start' }}>
              {d.state === 'draft' ? (
                <button class="btn yellow" onClick={doClose} disabled={closing}>
                  {closing ? <Spinner /> : null} Cerrar período
                </button>
              ) : (
                <>
                  <button class="btn secondary" onClick={() => setAdjusting(true)}>
                    Agregar ajuste
                  </button>
                  <button class="btn secondary" onClick={exportCsv} disabled={exporting}>
                    {exporting ? <Spinner /> : null} Exportar CSV
                  </button>
                </>
              )}
            </div>
            {d.state === 'draft' ? <p class="faint" style={{ marginTop: 10 }}>Cerrar es definitivo: el cálculo queda inmutable. Los cambios posteriores se resuelven con ajustes.</p> : null}
          </section>
        </>
      ) : null}
      {adjusting ? (
        <AdjustDialog
          id={id}
          onClose={() => setAdjusting(false)}
          onDone={() => {
            setAdjusting(false);
            detail.reload();
            onChanged();
          }}
        />
      ) : null}
    </Drawer>
  );
}

function AdjustDialog({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [key] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pesosValue = Number(amount.replace(',', '.'));
  const cents = Math.round(pesosValue * 100);
  const valid = Number.isFinite(pesosValue) && cents !== 0 && Math.abs(cents) <= 100_000_000 && reason.trim().length >= 10;

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('POST', `/v1/ops/settlements/${id}/adjustments`, { amountCents: cents, reason: reason.trim(), idempotencyKey: key });
      toast('Ajuste agregado.');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Agregar ajuste" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        <p class="muted">Un ajuste no cambia el cálculo cerrado: se suma al saldo final. Positivo: a favor del conductor. Negativo: a favor de MOVI.</p>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        <Field label="Importe en pesos" hint="Por ejemplo 1500 o -250,50.">
          <input class="input" inputMode="decimal" value={amount} onInput={(e) => setAmount((e.target as HTMLInputElement).value)} data-autofocus />
        </Field>
        <Field label="Motivo" hint="Entre 10 y 300 caracteres. Queda en la auditoría.">
          <textarea class="textarea" maxLength={300} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn" disabled={busy || !valid}>
            {busy ? <Spinner /> : null} Agregar ajuste {valid ? `(${money(cents)})` : ''}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------- Reglas de comisión ----------
function Rules() {
  const list = usePaged<'items', Rule>('/v1/ops/commission-rules', 'items', {});
  const [creating, setCreating] = useState(false);
  return (
    <>
      <div class="alert warn" style={{ marginBottom: 14 }}>
        No hay un porcentaje de comisión por defecto. Sin una regla vigente no se puede cerrar ningún período. El porcentaje lo define Santino (decisión de negocio NEG-02).
      </div>
      <div class="toolbar">
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
        <button class="btn yellow" onClick={() => setCreating(true)}>
          Nueva regla
        </button>
      </div>
      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vigente desde</th>
              <th class="num">Comisión</th>
              <th>Creada</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((r) => (
              <tr key={r.id}>
                <td>{day(r.effective_at)}</td>
                <td class="num">{pct(r.commission_bps)}</td>
                <td>{when(r.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>Todavía no hay reglas. Creá la primera para poder cerrar períodos.</Empty> : null}
        <LoadMore state={list} />
      </div>
      {creating ? (
        <NewRule
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            list.reload();
          }}
        />
      ) : null}
    </>
  );
}

function NewRule({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [from, setFrom] = useState('');
  const [percent, setPercent] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = Number(percent.replace(',', '.'));
  const bps = Math.round(value * 100);
  const valid = Boolean(from) && percent !== '' && Number.isFinite(value) && value >= 0 && value <= 100 && reason.trim().length >= 10;

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post('/v1/ops/commission-rules', { effectiveAt: midnight(from), commissionBps: bps, reason: reason.trim() });
      toast('Regla creada.');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Nueva regla de comisión" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        <p class="muted">Las reglas no se editan: se agrega una nueva con su fecha de vigencia. No puede alterar un período ya cerrado.</p>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Vigente desde (00:00)">
            <input class="input" type="date" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} data-autofocus />
          </Field>
          <Field label="Comisión de MOVI (%)" hint="Entre 0 y 100. Las propinas no pagan comisión.">
            <input class="input" inputMode="decimal" value={percent} onInput={(e) => setPercent((e.target as HTMLInputElement).value)} />
          </Field>
        </div>
        <Field label="Motivo" hint="Entre 10 y 300 caracteres. Queda en la auditoría.">
          <textarea class="textarea" maxLength={300} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn yellow" disabled={busy || !valid}>
            {busy ? <Spinner /> : null} Crear regla
          </button>
        </div>
      </form>
    </Dialog>
  );
}
