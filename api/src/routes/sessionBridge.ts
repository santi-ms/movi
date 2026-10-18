import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';
import { env } from '../env.js';
import { newSessionToken, sha256 } from '../lib/crypto.js';
import { conflict, parse } from '../lib/errors.js';
import { requireAuth, type AppEnv } from '../middleware/auth.js';
import { requireDriverAuth, type DriverEnv } from '../middleware/driverAuth.js';
import { loadDriver, toAccountDto, toDriverDto } from '../services/drivers.js';

type BridgeEnv = { Variables: AppEnv['Variables'] & DriverEnv['Variables'] };
export const sessionBridge = new Hono<BridgeEnv>();
const input = z.object({ device: z.string().max(120).optional() }).strict();
const freshRequired = () => conflict('Volvé a verificar tu celular para ingresar al otro modo.', 'phone_verification_required');

/** El token del modo de origen va en Authorization. No acepta teléfono ni rol del cliente. */
sessionBridge.post('/driver/auth/from-passenger', requireAuth, async (c) => {
  const raw = await c.req.text();
  const body = parse(input, raw ? JSON.parse(raw) : {});
  const sessionId = c.get('sessionId')!;
  const token = newSessionToken();
  const [, result] = await db().transaction((sql) => [
    sql`select id from sessions where id = ${sessionId} for update`,
    sql`with source as (
      select u.phone, u.is_review, s.phone_verified_at from sessions s join users u on u.id = s.user_id
      where s.id = ${sessionId} and s.revoked_at is null and s.expires_at > clock_timestamp()
        and s.phone_verified_at > clock_timestamp() - interval '10 minutes'
        and (not u.is_review or ${env.mode === 'demo'})
    ), account as (
      insert into driver_accounts (phone, is_review) select phone, is_review from source
      on conflict (phone) do update set updated_at = now(), is_review = driver_accounts.is_review or excluded.is_review
        where not driver_accounts.is_review or ${env.mode === 'demo'}
      returning *, (xmax = 0) as is_new
    ), issued as (
      insert into driver_sessions (account_id, token_hash, device, expires_at, phone_verified_at)
      select a.id, ${sha256(token)}, ${body.device ?? null}, now() + interval '120 days', s.phone_verified_at
      from account a, source s returning account_id
    ) select a.* from account a join issued i on i.account_id = a.id`,
  ]);
  const account = result?.[0];
  if (!account) throw freshRequired();
  const driver = account.driver_id ? await loadDriver(account.driver_id) : null;
  return c.json({ token, isNew: account.is_new, account: toAccountDto({ id: account.id, phone: account.phone,
    driverId: account.driver_id, status: account.status, createdAt: new Date(account.created_at).toISOString(), isReview: account.is_review }), driver: driver ? toDriverDto(driver) : null });
});

sessionBridge.post('/auth/from-driver', requireDriverAuth, async (c) => {
  const raw = await c.req.text();
  const body = parse(input, raw ? JSON.parse(raw) : {});
  const sessionId = c.get('driverSessionId')!;
  const token = newSessionToken();
  const [, result] = await db().transaction((sql) => [
    sql`select id from driver_sessions where id = ${sessionId} for update`,
    sql`with source as (
      select a.phone, a.is_review, s.phone_verified_at from driver_sessions s join driver_accounts a on a.id = s.account_id
      where s.id = ${sessionId} and s.revoked_at is null and s.expires_at > clock_timestamp()
        and s.phone_verified_at > clock_timestamp() - interval '10 minutes'
        and (not a.is_review or ${env.mode === 'demo'})
    ), account as (
      insert into users (phone, is_review) select phone, is_review from source
      on conflict (phone) do update set updated_at = now(), is_review = users.is_review or excluded.is_review
        where not users.is_review or ${env.mode === 'demo'}
      returning *, (xmax = 0) as is_new
    ), issued as (
      insert into sessions (user_id, token_hash, device, expires_at, phone_verified_at)
      select a.id, ${sha256(token)}, ${body.device ?? null}, now() + interval '120 days', s.phone_verified_at
      from account a, source s returning user_id
    ) select a.* from account a join issued i on i.user_id = a.id`,
  ]);
  const user = result?.[0];
  if (!user) throw freshRequired();
  return c.json({ token, isNew: user.is_new || !user.first_name, user: { id: user.id, phone: user.phone,
    firstName: user.first_name, lastName: user.last_name, email: user.email, rating: Number(user.rating), createdAt: new Date(user.created_at).toISOString() } });
});
