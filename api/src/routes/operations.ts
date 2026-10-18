import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';
import { sha256 } from '../lib/crypto.js';
import { ApiError, conflict, notFound, parse, unauthorized } from '../lib/errors.js';
import { DISPATCH_LOCK } from '../services/dispatch.js';

type Actor = { id: string; role: 'viewer' | 'reviewer' | 'admin'; sessionId: string };
export const operations = new Hono<{ Variables: { actor: Actor } }>();
operations.use(async (c, next) => {
  const token = c.req.header('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) throw unauthorized();
  const [actor] = await db()`select a.id, a.role, s.id as session_id from operation_sessions s
    join operation_accounts a on a.id = s.account_id where s.token_hash = ${sha256(token)}
      and s.revoked_at is null and s.expires_at > clock_timestamp() and a.disabled_at is null`;
  if (!actor) throw unauthorized();
  c.set('actor', { id: actor.id as string, role: actor.role as Actor['role'], sessionId: actor.session_id as string });
  await next();
});

operations.get('/me', (c) => {
  const actor = c.get('actor');
  return c.json({ account: { id: actor.id, role: actor.role } });
});
operations.post('/logout', async (c) => {
  await db()`update operation_sessions set revoked_at = now() where id = ${c.get('actor').sessionId}`;
  return c.json({ ok: true });
});
operations.get('/drivers', async (c) => {
  const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(100).default(30) }), c.req.query());
  // Sin teléfonos, documentos ni tokens en el listado operativo.
  const rows = await db()`select a.id, a.status, a.created_at, d.first_name, d.last_name, d.ride_type
    from driver_accounts a left join drivers d on d.id = a.driver_id where not a.is_review
    order by a.created_at desc, a.id desc limit ${limit}`;
  return c.json({ accounts: rows });
});
operations.patch('/drivers/:id/status', async (c) => {
  const actor = c.get('actor');
  if (actor.role === 'viewer') throw new ApiError(403, 'forbidden', 'Tu rol no permite revisar conductores.');
  const id = parse(z.uuid(), c.req.param('id'));
  const body = parse(z.object({ status: z.enum(['approved','suspended']), reason: z.string().trim().min(10).max(300) }).strict(), await c.req.json());
  const [account] = await db()`select id, driver_id, is_review from driver_accounts where id = ${id}`;
  if (!account || account.is_review) throw notFound('Cuenta no encontrada');
  if (!account.driver_id) throw conflict('Faltan los datos del conductor.', 'profile_required');
  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select s.id from operation_sessions s join operation_accounts a on a.id = s.account_id
      where s.id = ${actor.sessionId} and a.id = ${actor.id} for update of s, a`,
    q`with changed as (
      update driver_accounts set status = ${body.status}, updated_at = now()
      where id = ${id} and not is_review and driver_id is not null
        and (${body.status} <> 'suspended' or not exists(select 1 from rides r
          where r.driver_id = driver_accounts.driver_id and r.status in ('accepted','arrived','in_progress')))
        and exists(select 1 from operation_sessions s join operation_accounts a on a.id = s.account_id
          where s.id = ${actor.sessionId} and s.revoked_at is null and s.expires_at > clock_timestamp()
            and a.disabled_at is null and a.role in ('reviewer','admin'))
      returning id, driver_id
    ), offline as (
      update drivers set is_online = false, online_since = null
      where id in (select driver_id from changed) and ${body.status} = 'suspended'
    ), released as (
      update rides set offer_driver_id = null, offer_expires_at = null
      where offer_driver_id in (select driver_id from changed) and status = 'searching' and ${body.status} = 'suspended'
    ) insert into operation_audit(actor_id,action,target_id,reason)
      select ${actor.id}, ${'driver.' + body.status}, id, ${body.reason} from changed returning id`,
  ]);
  if (!result[2]?.length) {
    const [active] = await db()`select id from rides where driver_id = ${account.driver_id} and status in ('accepted','arrived','in_progress') limit 1`;
    if (active && body.status === 'suspended') throw conflict('Atendé el viaje activo antes de suspender al conductor.', 'driver_has_active_ride');
    throw unauthorized('La sesión operativa venció o cambió de permisos.');
  }
  return c.json({ ok: true });
});
operations.get('/audit', async (c) => {
  if (c.get('actor').role !== 'admin') throw new ApiError(403, 'forbidden', 'Se requiere rol administrador.');
  const rows = await db()`select id, actor_id, action, target_id, reason, created_at from operation_audit order by created_at desc, id desc limit 100`;
  return c.json({ events: rows });
});
