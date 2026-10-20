import { useState } from 'preact/hooks';

import { errorText, patch, post, type Role } from '../api';
import { shortId, when } from '../format';
import { Badge, Dialog, Drawer, Empty, ErrorBox, Field, LoadMore, Segmented, Spinner, toast, usePaged } from '../ui';

export type Incident = {
  id: string;
  ride_id: string | null;
  reporter_mode: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'resolved';
  assignee_id: string | null;
  created_at: string;
  updated_at: string;
};
type Note = { id: string; actor_id: string | null; body: string; created_at: string };

const TYPE: Record<string, string> = { safety: 'Seguridad', payment: 'Pago', service: 'Servicio', technical: 'Técnico', other: 'Otro' };
const SEVERITY: Record<string, string> = { low: 'Baja', medium: 'Media', high: 'Alta', critical: 'Crítica' };
const SEVERITY_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'info'> = { low: 'info', medium: 'warn', high: 'bad', critical: 'bad' };
const STATUS: Record<string, string> = { open: 'Abierto', investigating: 'En investigación', resolved: 'Resuelto' };
const STATUS_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'info'> = { open: 'warn', investigating: 'info', resolved: 'ok' };
const REPORTER: Record<string, string> = { operator: 'Operación', rider: 'Pasajero', driver: 'Conductor' };

const FILTERS: { value: Incident['status'] | 'all'; label: string }[] = [
  { value: 'open', label: 'Abiertos' },
  { value: 'investigating', label: 'En investigación' },
  { value: 'resolved', label: 'Resueltos' },
  { value: 'all', label: 'Todos' },
];

export function Incidents({ role }: { role: Role }) {
  const [status, setStatus] = useState<Incident['status'] | 'all'>('open');
  const [severity, setSeverity] = useState('');
  const [open, setOpen] = useState<Incident | null>(null);
  const [creating, setCreating] = useState(false);
  const list = usePaged<'items', Incident>('/v1/ops/incidents', 'items', { status: status === 'all' ? undefined : status, severity });
  const canWrite = role !== 'viewer';

  return (
    <>
      <div class="page-head">
        <div>
          <h1>Incidentes</h1>
          <p>Problemas reportados durante o después de un viaje. Son notas internas: no las ve el pasajero ni el conductor.</p>
        </div>
        {canWrite ? (
          <button class="btn yellow" onClick={() => setCreating(true)}>
            Nuevo incidente
          </button>
        ) : null}
      </div>

      <div class="toolbar">
        <Segmented label="Estado" value={status} options={FILTERS} onChange={setStatus} />
        <select class="select" style={{ width: 'auto' }} value={severity} onChange={(e) => setSeverity((e.target as HTMLSelectElement).value)} aria-label="Gravedad">
          <option value="">Toda gravedad</option>
          {Object.entries(SEVERITY).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
      </div>

      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}

      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Gravedad</th>
              <th>Tipo</th>
              <th>Estado</th>
              <th>Reportó</th>
              <th>Viaje</th>
              <th>Abierto</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((i) => (
              <tr key={i.id} class="click" tabIndex={0} onClick={() => setOpen(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(i))}>
                <td>
                  <Badge tone={SEVERITY_TONE[i.severity]}>{SEVERITY[i.severity]}</Badge>
                </td>
                <td>{TYPE[i.type] ?? i.type}</td>
                <td>
                  <Badge tone={STATUS_TONE[i.status]}>{STATUS[i.status]}</Badge>
                </td>
                <td>{REPORTER[i.reporter_mode] ?? i.reporter_mode}</td>
                <td class="mono">{shortId(i.ride_id)}</td>
                <td>{when(i.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>No hay incidentes con este filtro.</Empty> : null}
        <LoadMore state={list} />
      </div>

      {open ? (
        <IncidentDrawer
          incident={open}
          canWrite={canWrite}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            list.reload();
          }}
        />
      ) : null}
      {creating ? (
        <IncidentDialog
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

function IncidentDrawer({ incident, canWrite, onClose, onChanged }: { incident: Incident; canWrite: boolean; onClose: () => void; onChanged: () => void }) {
  const notes = usePaged<'items', Note>(`/v1/ops/incidents/${incident.id}/notes`, 'items', {});
  const [status, setStatus] = useState<Incident['status']>(incident.status);
  const [reason, setReason] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeStatus = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await patch(`/v1/ops/incidents/${incident.id}`, { status, reason: reason.trim() });
      toast('Incidente actualizado.');
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const addNote = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post(`/v1/ops/incidents/${incident.id}/notes`, { body: body.trim() });
      setBody('');
      toast('Nota agregada.');
      notes.reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={`${TYPE[incident.type] ?? incident.type} · ${SEVERITY[incident.severity]}`}
      subtitle={
        <>
          <Badge tone={STATUS_TONE[incident.status]}>{STATUS[incident.status]}</Badge> <span class="faint">Abierto {when(incident.created_at)}</span>
        </>
      }
      onClose={onClose}
    >
      <section>
        <h3>Datos</h3>
        <dl class="dl">
          <dt>Reportó</dt>
          <dd>{REPORTER[incident.reporter_mode] ?? incident.reporter_mode}</dd>
          <dt>Viaje</dt>
          <dd class="mono">{incident.ride_id ?? 'Sin viaje asociado'}</dd>
          <dt>Actualizado</dt>
          <dd>{when(incident.updated_at)}</dd>
        </dl>
      </section>

      <section>
        <h3>Notas internas</h3>
        {notes.error ? <ErrorBox error={notes.error} retry={notes.reload} /> : null}
        <ul class="timeline">
          {notes.items.map((n) => (
            <li key={n.id}>
              <span class="faint">{when(n.created_at)}</span>
              <span style={{ whiteSpace: 'pre-wrap' }}>{n.body}</span>
            </li>
          ))}
        </ul>
        <LoadMore state={notes} />
        {canWrite ? (
          <form onSubmit={addNote} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            <Field label="Agregar nota" hint="Entre 10 y 2000 caracteres.">
              <textarea class="textarea" maxLength={2000} value={body} onInput={(e) => setBody((e.target as HTMLTextAreaElement).value)} />
            </Field>
            <div class="actions">
              <button class="btn secondary" type="submit" disabled={busy || body.trim().length < 10}>
                Guardar nota
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {canWrite ? (
        <section>
          <h3>Cambiar estado</h3>
          {error ? <div class="alert" role="alert" style={{ marginBottom: 10 }}>{error}</div> : null}
          <form onSubmit={changeStatus} style={{ display: 'grid', gap: 12 }}>
            <Field label="Estado">
              <select class="select" value={status} onChange={(e) => setStatus((e.target as HTMLSelectElement).value as Incident['status'])}>
                {Object.entries(STATUS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Motivo del cambio" hint="Entre 10 y 300 caracteres. Queda en la auditoría.">
              <textarea class="textarea" style={{ minHeight: 64 }} maxLength={300} value={reason} onInput={(e) => setReason((e.target as HTMLTextAreaElement).value)} />
            </Field>
            <div class="actions">
              <button class="btn" type="submit" disabled={busy || reason.trim().length < 10 || status === incident.status}>
                {busy ? <Spinner /> : null} Guardar estado
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </Drawer>
  );
}

export function IncidentDialog({ onClose, onDone, rideId }: { onClose: () => void; onDone: () => void; rideId?: string }) {
  const [type, setType] = useState('service');
  const [severity, setSeverity] = useState('medium');
  const [ride, setRide] = useState(rideId ?? '');
  const [reporter, setReporter] = useState('operator');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post('/v1/ops/incidents', { type, severity, note: note.trim(), reporterMode: reporter, rideId: ride.trim() || undefined });
      toast('Incidente registrado.');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Nuevo incidente" onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        {error ? <div class="alert" role="alert">{error}</div> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Tipo">
            <select class="select" value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value)} data-autofocus>
              {Object.entries(TYPE).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Gravedad">
            <select class="select" value={severity} onChange={(e) => setSeverity((e.target as HTMLSelectElement).value)}>
              {Object.entries(SEVERITY).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Quién lo reportó" hint="Registra lo que declaró esa persona; no es un reporte hecho desde su app.">
          <select class="select" value={reporter} onChange={(e) => setReporter((e.target as HTMLSelectElement).value)}>
            {Object.entries(REPORTER).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Viaje (opcional)" hint="Identificador completo del viaje.">
          <input class="input mono" value={ride} onInput={(e) => setRide((e.target as HTMLInputElement).value)} placeholder="00000000-0000-0000-0000-000000000000" />
        </Field>
        <Field label="Qué pasó" hint="Entre 10 y 2000 caracteres.">
          <textarea class="textarea" maxLength={2000} value={note} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class="btn yellow" disabled={busy || note.trim().length < 10}>
            {busy ? <Spinner /> : null} Registrar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
