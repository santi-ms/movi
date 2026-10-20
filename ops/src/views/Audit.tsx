import { shortId, when } from '../format';
import { Empty, ErrorBox, LoadMore, usePaged } from '../ui';

type AuditEvent = { id: string; actor_id: string | null; action: string; target_id: string | null; reason: string | null; created_at: string };

const ACTION: Record<string, string> = {
  'driver.approved': 'Conductor aprobado',
  'driver.rejected': 'Conductor rechazado',
  'driver.suspended': 'Conductor suspendido',
  'driver.reapplied': 'Conductor volvió a postularse',
  'ride.cancel': 'Viaje cancelado por soporte',
  'ride.reassign': 'Viaje reasignado por soporte',
  'ride.resolve': 'Viaje marcado como resuelto',
  'ride.contacts': 'Teléfonos del viaje revelados',
  'incident.created': 'Incidente registrado',
  'incident.updated': 'Incidente actualizado',
  'incident.note': 'Nota de incidente',
  'commission.created': 'Regla de comisión creada',
  'settlement.draft': 'Período de liquidación creado',
  'settlement.closed': 'Período de liquidación cerrado',
  'settlement.adjusted': 'Ajuste de liquidación',
  'settlement.export': 'Liquidación exportada',
  'document.url': 'Documento privado abierto',
};

export function Audit() {
  const list = usePaged<'events', AuditEvent>('/v1/ops/audit', 'events', {});
  return (
    <>
      <div class="page-head">
        <div>
          <h1>Auditoría</h1>
          <p>Quién hizo qué y por qué. Solo lectura, del más nuevo al más viejo.</p>
        </div>
        <button class="btn secondary" onClick={list.reload} disabled={list.loading}>
          Actualizar
        </button>
      </div>
      {list.error ? <ErrorBox error={list.error} retry={list.reload} /> : null}
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cuándo</th>
              <th>Acción</th>
              <th>Destino</th>
              <th>Operador</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((e) => (
              <tr key={e.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{when(e.created_at)}</td>
                <td>{ACTION[e.action] ?? e.action}</td>
                <td class="mono">{shortId(e.target_id)}</td>
                <td class="mono">{shortId(e.actor_id)}</td>
                <td class="muted">{e.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.loading && !list.items.length && !list.error ? <Empty>Todavía no hay eventos.</Empty> : null}
        <LoadMore state={list} />
      </div>
    </>
  );
}
