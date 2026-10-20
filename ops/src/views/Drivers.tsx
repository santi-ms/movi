import { useEffect, useState } from 'preact/hooks';

import { errorText, get, post, type DriverAccount, type DriverStatus, type Role } from '../api';
import { day, when } from '../format';
import { Badge, Dialog, Drawer, Empty, ErrorBox, Field, LoadMore, Segmented, Spinner, toast, useAsync, usePaged } from '../ui';

const STATUS_LABEL: Record<DriverStatus, string> = { pending: 'Pendiente', approved: 'Aprobado', rejected: 'Rechazado', suspended: 'Suspendido' };
const STATUS_TONE: Record<DriverStatus, 'ok' | 'warn' | 'bad' | 'info'> = { pending: 'warn', approved: 'ok', rejected: 'bad', suspended: 'bad' };

export const REASONS = [
  { value: 'documents_incomplete', label: 'Documentos incompletos' },
  { value: 'identity_unverified', label: 'Identidad sin verificar' },
  { value: 'vehicle_ineligible', label: 'Vehículo no habilitado' },
  { value: 'conduct', label: 'Conducta' },
  { value: 'other', label: 'Otro (explicá el motivo)' },
] as const;

const REASON_LABEL: Record<string, string> = { approved: 'Aprobado', ...Object.fromEntries(REASONS.map((r) => [r.value, r.label])) };

const ride = (t: string | null) => ({ auto: 'Auto', moto: 'Moto', remis: 'Remis', xl: 'XL' })[t ?? ''] ?? t ?? '—';

const nameOf = (a: DriverAccount) => [a.first_name, a.last_name].filter(Boolean).join(' ') || 'Sin perfil';

function Methods({ a }: { a: DriverAccount }) {
  const items = [...a.providers.map((p) => (p === 'google' ? 'Google' : p === 'apple' ? 'Apple' : p)), ...(a.sms_login ? ['SMS'] : [])];
  if (!items.length) return <span class="faint">—</span>;
  return (
    <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
      {items.map((i) => (
        <Badge key={i}>{i}</Badge>
      ))}
    </span>
  );
}

const TABS: { value: DriverStatus | 'all'; label: string }[] = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'approved', label: 'Aprobados' },
  { value: 'rejected', label: 'Rechazados' },
  { value: 'suspended', label: 'Suspendidos' },
  { value: 'all', label: 'Todos' },
];

export function Drivers({ role }: { role: Role }) {
  const [tab, setTab] = useState<DriverStatus | 'all'>('pending');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState<DriverAccount | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const list = usePaged<'accounts', DriverAccount>('/v1/ops/drivers', 'accounts', { status: tab === 'all' ? undefined : tab, q: debounced });

  return (
    <>
      <div class="page-head">
        <div>
          <h1>Conductores</h1>
          <p>Quién se postuló, con qué vehículo y cómo contactarlo. Aprobá solo después de confirmar la identidad.</p>
        </div>
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
      </div>

      <div class="toolbar">
        <Segmented label="Estado" value={tab} options={TABS} onChange={setTab} />
        <input class="input grow" type="search" placeholder="Buscar por nombre, apellido o patente" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Buscar conductor" style={{ maxWidth: 380 }} />
      </div>

      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}

      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Conductor</th>
              <th>Vehículo</th>
              <th>Contacto</th>
              <th>Ingreso</th>
              <th>Alta</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((a) => (
              <tr key={a.id} class="click" tabIndex={0} onClick={() => setOpen(a)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(a))}>
                <td>
                  <strong>{nameOf(a)}</strong>
                </td>
                <td>
                  {a.vehicle_make ? `${a.vehicle_make} ${a.vehicle_model ?? ''}`.trim() : '—'}
                  <div class="faint">{[ride(a.ride_type), a.vehicle_color, a.plate].filter(Boolean).join(' · ')}</div>
                </td>
                <td class="mono">{a.contact_phone ?? '—'}</td>
                <td>
                  <Methods a={a} />
                </td>
                <td>{day(a.created_at)}</td>
                <td>
                  <Badge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>{tab === 'pending' ? 'No hay conductores esperando aprobación.' : 'No hay conductores con este filtro.'}</Empty> : null}
        <LoadMore state={list} />
      </div>

      {open ? (
        <DriverDrawer
          account={open}
          role={role}
          onClose={() => setOpen(null)}
          onDecided={() => {
            setOpen(null);
            list.reload();
          }}
        />
      ) : null}
    </>
  );
}

type Doc = { id: string; kind: string; mime: string; size_bytes: number; created_at: string };
const DOC_KIND: Record<string, string> = { identity: 'Identidad', license: 'Licencia', vehicle: 'Vehículo', insurance: 'Seguro' };

function DriverDrawer({ account: a, role, onClose, onDecided }: { account: DriverAccount; role: Role; onClose: () => void; onDecided: () => void }) {
  const [decision, setDecision] = useState<'approved' | 'rejected' | 'suspended' | null>(null);
  const docs = useAsync((signal) => get<{ documents?: Doc[]; items?: Doc[] }>(`/v1/ops/drivers/${a.id}/documents`, signal), [a.id]);
  const files = docs.data?.documents ?? docs.data?.items ?? [];
  const canDecide = role !== 'viewer';

  const allowed: { to: 'approved' | 'rejected' | 'suspended'; label: string; kind: string }[] = [];
  if (a.status !== 'approved') allowed.push({ to: 'approved', label: 'Aprobar', kind: 'yellow' });
  if (a.status === 'pending' || a.status === 'suspended') allowed.push({ to: 'rejected', label: 'Rechazar', kind: 'danger' });
  if (a.status === 'approved') allowed.push({ to: 'suspended', label: 'Suspender', kind: 'danger' });

  const openDoc = async (doc: Doc) => {
    try {
      const res = await post<{ url: string }>(`/v1/ops/documents/${doc.id}/url`, { reason: 'Revisión documental de la postulación' });
      window.open(res.url, '_blank', 'noopener');
    } catch (err) {
      toast(errorText(err), 'bad');
    }
  };

  return (
    <Drawer title={nameOf(a)} subtitle={<Badge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>} onClose={onClose}>
      <section>
        <h3>Persona y contacto</h3>
        <dl class="dl">
          <dt>Celular de contacto</dt>
          <dd class="mono">
            {a.contact_phone ?? '—'}{' '}
            {a.contact_phone ? <Badge tone={a.contact_phone_verified ? 'ok' : 'warn'}>{a.contact_phone_verified ? 'Verificado por SMS' : 'Sin verificar'}</Badge> : null}
          </dd>
          <dt>Ingreso</dt>
          <dd>
            <Methods a={a} />
          </dd>
          <dt>Alta</dt>
          <dd>{when(a.created_at)}</dd>
          <dt>Última actividad</dt>
          <dd>{when(a.last_active_at)}</dd>
        </dl>
        {!a.contact_phone_verified ? (
          <div class="alert warn" style={{ marginTop: 12 }}>
            El celular lo cargó la propia persona y no está verificado. Llamalo y confirmá su identidad antes de aprobar.
          </div>
        ) : null}
      </section>

      <section>
        <h3>Vehículo</h3>
        <dl class="dl">
          <dt>Tipo</dt>
          <dd>{ride(a.ride_type)}</dd>
          <dt>Marca y modelo</dt>
          <dd>{[a.vehicle_make, a.vehicle_model].filter(Boolean).join(' ') || '—'}</dd>
          <dt>Color</dt>
          <dd>{a.vehicle_color ?? '—'}</dd>
          <dt>Patente</dt>
          <dd class="mono">{a.plate ?? '—'}</dd>
        </dl>
      </section>

      <section>
        <h3>Documentos</h3>
        {docs.loading ? <Spinner /> : null}
        {docs.error ? (
          <div class="alert info">{docs.error}</div>
        ) : !docs.loading && !files.length ? (
          <p class="muted">No cargó documentos.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {files.map((d) => (
              <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span>
                  {DOC_KIND[d.kind] ?? d.kind} <span class="faint">· {d.mime.replace('application/', '').replace('image/', '')} · {Math.round(d.size_bytes / 1024)} KB · {day(d.created_at)}</span>
                </span>
                {canDecide ? (
                  <button class="btn secondary small" onClick={() => openDoc(d)}>
                    Ver
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {a.review_reason_code ? (
        <section>
          <h3>Última decisión</h3>
          <dl class="dl">
            <dt>Motivo</dt>
            <dd>{REASON_LABEL[a.review_reason_code] ?? a.review_reason_code}</dd>
            {a.review_reason_text ? (
              <>
                <dt>Detalle</dt>
                <dd>{a.review_reason_text}</dd>
              </>
            ) : null}
            <dt>Fecha</dt>
            <dd>{when(a.reviewed_at)}</dd>
          </dl>
        </section>
      ) : null}

      {canDecide ? (
        <section>
          <h3>Decisión</h3>
          <div class="actions" style={{ justifyContent: 'flex-start' }}>
            {allowed.map((x) => (
              <button key={x.to} class={`btn ${x.kind}`} onClick={() => setDecision(x.to)}>
                {x.label}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div class="alert info">Tu rol es de solo lectura: no podés aprobar ni rechazar.</div>
      )}

      {decision ? <DecisionDialog account={a} target={decision} onClose={() => setDecision(null)} onDone={onDecided} /> : null}
    </Drawer>
  );
}

function DecisionDialog({ account: a, target, onClose, onDone }: { account: DriverAccount; target: 'approved' | 'rejected' | 'suspended'; onClose: () => void; onDone: () => void }) {
  const approve = target === 'approved';
  const [code, setCode] = useState<string>(approve ? 'approved' : 'documents_incomplete');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = approve ? `Aprobar a ${nameOf(a)}` : target === 'rejected' ? `Rechazar a ${nameOf(a)}` : `Suspender a ${nameOf(a)}`;
  const needsText = code === 'other';
  const valid = !needsText || text.trim().length >= 10;

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post(`/v1/ops/drivers/${a.id}/decision`, { status: target, reasonCode: code, text: text.trim() || undefined });
      toast(approve ? 'Conductor aprobado.' : target === 'rejected' ? 'Conductor rechazado.' : 'Conductor suspendido.');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
        {approve ? (
          <p class="muted">Va a poder conectarse y recibir pedidos apenas se actualice su app. Queda registrado quién lo aprobó.</p>
        ) : (
          <p class="muted">El conductor ve el motivo en su app. {target === 'suspended' ? 'Se desconecta y no recibe más ofertas.' : 'Puede corregir su perfil y volver a postularse.'}</p>
        )}
        {error ? <div class="alert" role="alert">{error}</div> : null}
        {!approve ? (
          <Field label="Motivo">
            <select class="select" value={code} onChange={(e) => setCode((e.target as HTMLSelectElement).value)} data-autofocus>
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label={approve ? 'Nota de la aprobación (opcional)' : needsText ? 'Explicá el motivo' : 'Detalle (opcional)'} hint={needsText ? 'Mínimo 10 caracteres. Máximo 300.' : approve ? 'Por ejemplo, cómo confirmaste la identidad. Máximo 300 caracteres.' : 'Máximo 300 caracteres.'}>
          <textarea class="textarea" maxLength={300} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        </Field>
        <div class="actions">
          <button type="button" class="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" class={`btn ${approve ? 'yellow' : 'danger'}`} disabled={busy || !valid}>
            {busy ? <Spinner /> : null} {approve ? 'Aprobar' : target === 'rejected' ? 'Rechazar' : 'Suspender'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
