import { useState } from 'preact/hooks';

import { errorText, post, type Role } from '../api';
import { pesos, shortId, when } from '../format';
import { Badge, Dialog, Drawer, Empty, ErrorBox, Field, LoadMore, Spinner, toast, usePaged } from '../ui';
import { IncidentDialog } from './Incidents';

type Ride = {
  id: string;
  status: string;
  driver_id: string | null;
  rider_id: string | null;
  requested_at: string;
  payment_method: string;
  payment_status: string;
  price_estimate: string | null;
  final_price: string | null;
  tip: string | null;
  rider_phone: string | null;
  driver_phone: string | null;
};
type RideEvent = { id: string; kind: string; data: Record<string, unknown> | null; actor_id: string | null; created_at: string };

const STATUS: Record<string, string> = { searching: 'Buscando', accepted: 'Aceptado', arrived: 'Llegó', in_progress: 'En viaje', completed: 'Completado', canceled: 'Cancelado' };
const STATUS_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'info'> = { searching: 'info', accepted: 'info', arrived: 'info', in_progress: 'warn', completed: 'ok', canceled: 'bad' };
const PAYMENT: Record<string, string> = { cash: 'Efectivo', mercadopago: 'Mercado Pago' };
const PAY_STATUS: Record<string, string> = { pending: 'Pendiente', paid: 'Pagado', failed: 'Falló', refunded: 'Reembolsado', charged_back: 'Contracargo' };
const KIND: Record<string, string> = {
  baseline: 'Estado inicial',
  'support.cancel': 'Soporte: cancelado',
  'support.reassign': 'Soporte: reasignado',
  'support.resolve': 'Soporte: resuelto',
};

export function Rides({ role }: { role: Role }) {
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [id, setId] = useState('');
  const [open, setOpen] = useState<Ride | null>(null);
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim());
  const list = usePaged<'items', Ride>('/v1/ops/rides', 'items', { status, from, to, id: validId ? id.trim() : undefined });

  return (
    <>
      <div class="page-head">
        <div>
          <h1>Viajes</h1>
          <p>Búsqueda y soporte. Los teléfonos salen enmascarados; solo un administrador puede verlos, con un motivo que queda auditado.</p>
        </div>
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
      </div>

      <div class="toolbar">
        <select class="select" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus((e.target as HTMLSelectElement).value)} aria-label="Estado del viaje">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <label class="field" style={{ gridTemplateColumns: 'auto auto', alignItems: 'center' }}>
          <span>Desde</span>
          <input class="input" type="date" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} style={{ width: 'auto' }} />
        </label>
        <label class="field" style={{ gridTemplateColumns: 'auto auto', alignItems: 'center' }}>
          <span>Hasta</span>
          <input class="input" type="date" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} style={{ width: 'auto' }} />
        </label>
        <input class="input mono grow" style={{ maxWidth: 380 }} placeholder="Identificador completo del viaje" value={id} onInput={(e) => setId((e.target as HTMLInputElement).value)} aria-label="Identificador del viaje" />
      </div>

      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}

      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Estado</th>
              <th>Medio</th>
              <th>Pago</th>
              <th class="num">Importe</th>
              <th>Viaje</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((r) => (
              <tr key={r.id} class="click" tabIndex={0} onClick={() => setOpen(r)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(r))}>
                <td>{when(r.requested_at)}</td>
                <td>
                  <Badge tone={STATUS_TONE[r.status]}>{STATUS[r.status] ?? r.status}</Badge>
                </td>
                <td>{PAYMENT[r.payment_method] ?? r.payment_method}</td>
                <td>{PAY_STATUS[r.payment_status] ?? r.payment_status}</td>
                <td class="num">{pesos(r.final_price ?? r.price_estimate)}</td>
                <td class="mono">{shortId(r.id)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>No hay viajes con este filtro.</Empty> : null}
        <LoadMore state={list} />
      </div>

      {open ? (
        <RideDrawer
          ride={open}
          role={role}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            list.reload();
          }}
        />
      ) : null}
    </>
  );
}

const ACTIONS: { action: 'cancel' | 'reassign' | 'resolve'; label: string; kind: string; help: string; when: (s: string) => boolean }[] = [
  { action: 'reassign', label: 'Reasignar', kind: 'secondary', help: 'Libera al conductor y vuelve a buscar otro.', when: (s) => ['searching', 'accepted', 'arrived'].includes(s) },
  { action: 'cancel', label: 'Cancelar viaje', kind: 'danger', help: 'Cancela el pedido. No cobra ni completa nada.', when: (s) => ['searching', 'accepted', 'arrived'].includes(s) },
  { action: 'resolve', label: 'Marcar resuelto', kind: 'secondary', help: 'Deja constancia de que soporte lo atendió; no cambia el estado ni el cobro.', when: () => true },
];

function RideDrawer({ ride, role, onClose, onChanged }: { ride: Ride; role: Role; onClose: () => void; onChanged: () => void }) {
  const events = usePaged<'items', RideEvent>(`/v1/ops/rides/${ride.id}/events`, 'items', {});
  const [action, setAction] = useState<(typeof ACTIONS)[number] | null>(null);
  const [incident, setIncident] = useState(false);
  const [phones, setPhones] = useState<{ rider: string | null; driver: string | null } | null>(null);
  const [reveal, setReveal] = useState(false);
  const canAct = role !== 'viewer';

  return (
    <Drawer title={`Viaje ${shortId(ride.id)}`} subtitle={<Badge tone={STATUS_TONE[ride.status]}>{STATUS[ride.status] ?? ride.status}</Badge>} onClose={onClose}>
      <section>
        <h3>Datos</h3>
        <dl class="dl">
          <dt>Identificador</dt>
          <dd class="mono">{ride.id}</dd>
          <dt>Pedido</dt>
          <dd>{when(ride.requested_at)}</dd>
          <dt>Importe</dt>
          <dd>
            {pesos(ride.final_price ?? ride.price_estimate)} <span class="faint">({ride.final_price ? 'final' : 'estimado'})</span>
            {Number(ride.tip) > 0 ? <span class="faint"> · propina {pesos(ride.tip)}</span> : null}
          </dd>
          <dt>Pago</dt>
          <dd>
            {PAYMENT[ride.payment_method] ?? ride.payment_method} · {PAY_STATUS[ride.payment_status] ?? ride.payment_status}
          </dd>
          <dt>Pasajero</dt>
          <dd class="mono">{phones ? phones.rider ?? '—' : ride.rider_phone ?? (ride.rider_id ? 'oculto' : 'cuenta eliminada')}</dd>
          <dt>Conductor</dt>
          <dd class="mono">{phones ? phones.driver ?? '—' : ride.driver_phone ?? (ride.driver_id ? 'oculto' : 'sin conductor')}</dd>
        </dl>
        {role === 'admin' && !phones && (ride.rider_id || ride.driver_id) ? (
          <div style={{ marginTop: 12 }}>
            <button class="btn secondary small" onClick={() => setReveal(true)}>
              Ver teléfonos (queda auditado)
            </button>
          </div>
        ) : null}
      </section>

      <section>
        <h3>Línea de tiempo</h3>
        {events.error ? <ErrorBox error={events.error} retry={events.reload} /> : null}
        <ul class="timeline">
          {events.items.map((e) => (
            <li key={e.id}>
              <span class="faint">{when(e.created_at)}</span>
              <span>
                <strong>{KIND[e.kind] ?? e.kind}</strong>
                {e.data && Object.keys(e.data).length ? <span class="faint mono"> {JSON.stringify(e.data)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        {!events.loading && !events.items.length && !events.error ? <p class="muted">Sin eventos registrados.</p> : null}
        <LoadMore state={events} />
      </section>

      {canAct ? (
        <section>
          <h3>Soporte</h3>
          <div class="actions" style={{ justifyContent: 'flex-start' }}>
            {ACTIONS.filter((a) => a.when(ride.status)).map((a) => (
              <button key={a.action} class={`btn ${a.kind}`} onClick={() => setAction(a)}>
                {a.label}
              </button>
            ))}
            <button class="btn secondary" onClick={() => setIncident(true)}>
              Registrar incidente
            </button>
          </div>
          {ride.status === 'in_progress' ? <p class="faint" style={{ marginTop: 10 }}>Un viaje en curso no se cancela desde soporte.</p> : null}
        </section>
      ) : null}

      {action ? (
        <ActionDialog
          ride={ride}
          action={action}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            onChanged();
          }}
        />
      ) : null}
      {reveal ? (
        <RevealDialog
          ride={ride}
          onClose={() => setReveal(false)}
          onDone={(p) => {
            setReveal(false);
            setPhones(p);
          }}
        />
      ) : null}
      {incident ? (
        <IncidentDialog
          rideId={ride.id}
          onClose={() => setIncident(false)}
          onDone={() => {
            setIncident(false);
          }}
        />
      ) : null}
    </Drawer>
  );
}

function ActionDialog({ ride, action, onClose, onDone }: { ride: Ride; action: (typeof ACTIONS)[number]; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post(`/v1/ops/rides/${ride.id}/actions`, { action: action.action, reason: reason.trim() });
      toast(action.action === 'cancel' ? 'Viaje cancelado.' : action.action === 'reassign' ? 'Viaje reasignado.' : 'Viaje marcado como resuelto.');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={`${action.label} · viaje ${shortId(ride.id)}`} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        <p class="muted">{action.help} No reintentes a ciegas: si el estado cambió, la API lo avisa.</p>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        <Field label="Motivo" hint="Entre 10 y 300 caracteres. Queda en la auditoría.">
          <textarea class="textarea" maxLength={300} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} data-autofocus />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Volver
          </button>
          <button type="submit" class={`btn ${action.kind === 'danger' ? 'danger' : ''}`} disabled={busy || reason.trim().length < 10}>
            {busy ? <Spinner /> : null} {action.label}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function RevealDialog({ ride, onClose, onDone }: { ride: Ride; onClose: () => void; onDone: (p: { rider: string | null; driver: string | null }) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await post<{ rider_phone: string | null; driver_phone: string | null }>(`/v1/ops/rides/${ride.id}/contacts`, { reason: reason.trim() });
      onDone({ rider: res.rider_phone, driver: res.driver_phone });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Ver teléfonos del viaje" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        <p class="muted">Quedan registrados quién los pidió y por qué. Usalos solo para atender este viaje.</p>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        <Field label="Motivo" hint="Entre 10 y 300 caracteres.">
          <textarea class="textarea" maxLength={300} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} data-autofocus />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn" disabled={busy || reason.trim().length < 10}>
            {busy ? <Spinner /> : null} Ver teléfonos
          </button>
        </div>
      </form>
    </Dialog>
  );
}
