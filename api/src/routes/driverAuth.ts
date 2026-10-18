import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { newSessionToken, sha256 } from "../lib/crypto.js";
import { ApiError, conflict, parse } from "../lib/errors.js";
import { currentAccount, requireDriverAuth, type DriverAccount, type DriverEnv } from "../middleware/driverAuth.js";
import { loadDriver, toAccountDto, toDriverDto } from "../services/drivers.js";
import { consumeOtp, startOtp } from "../services/otp.js";
import { isDriverReviewPhone } from '../services/review.js';
import { env } from '../env.js';
import { DISPATCH_LOCK } from '../services/dispatch.js';

const SESSION_DAYS = 120;

/** Ingreso a MOVI Conductor: mismo código por SMS que el pasajero, otra cuenta. */
export const driverAuth = new Hono<DriverEnv>();

driverAuth.post("/otp/start", async (c) => {
  const body = parse(z.object({ phone: z.string().min(6).max(24) }), await c.req.json());
  return c.json(await startOtp(body.phone, "MOVI Conductor"));
});

driverAuth.post("/otp/verify", async (c) => {
  const body = parse(
    z.object({ phone: z.string(), code: z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos"), device: z.string().max(120).optional() }),
    await c.req.json(),
  );
  const phone = await consumeOtp(body.phone, body.code);

  const [row] = (await db()`
    insert into driver_accounts (phone, is_review) values (${phone}, ${isDriverReviewPhone(phone)})
    on conflict (phone) do update set updated_at = now()
      where not driver_accounts.is_review or ${env.mode === 'demo'}
    returning id, phone, status, driver_id, created_at, is_review, (xmax = 0) as is_new
  `) as { id: string; phone: string; status: DriverAccount["status"]; driver_id: string | null; created_at: string; is_review: boolean; is_new: boolean }[];
  if (!row) throw new ApiError(500, "account_upsert_failed", "No pudimos crear tu cuenta.");

  const token = newSessionToken();
  await db()`insert into driver_sessions (account_id, token_hash, device, expires_at, phone_verified_at)
    values (${row.id}, ${sha256(token)}, ${body.device ?? null}, now() + ${`${SESSION_DAYS} days`}::interval, clock_timestamp())`;

  const account: DriverAccount = {
    id: row.id,
    phone: row.phone,
    status: row.status,
    driverId: row.driver_id,
    createdAt: new Date(row.created_at).toISOString(),
    isReview: row.is_review,
  };
  const driver = row.driver_id ? await loadDriver(row.driver_id) : null;
  return c.json({ token, isNew: row.is_new, account: toAccountDto(account), driver: driver ? toDriverDto(driver) : null });
});

driverAuth.post("/logout", requireDriverAuth, async (c) => {
  const account = currentAccount(c);
  const result = await db().transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`with revoked as (
      update driver_sessions set revoked_at = now() where id = ${c.get('driverSessionId')}
        and not exists(select 1 from rides where driver_id = ${account.driverId}::uuid and status in ('accepted','arrived','in_progress')) returning id
    ), offline as (
      update drivers set is_online=false,online_since=null where id=${account.driverId}::uuid and exists(select 1 from revoked)
    ), rejected as (
      update ride_offers set status='rejected',responded_at=now() where driver_id=${account.driverId}::uuid and status='offered'
        and exists(select 1 from revoked)
    ), released as (
      update rides set offer_driver_id=null,offer_expires_at=null,updated_at=now()
        where offer_driver_id=${account.driverId}::uuid and status='searching' and exists(select 1 from revoked)
    ) select id from revoked`,
  ]);
  if (!result[1]?.length) throw conflict('Terminá o cancelá el viaje antes de cerrar sesión.', 'ride_in_progress');
  return c.json({ ok: true });
});
