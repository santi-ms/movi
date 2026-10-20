import {clientIp} from '../services/usage.js';
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { newSessionToken, sha256 } from "../lib/crypto.js";
import { ApiError, conflict, parse } from "../lib/errors.js";
import { currentAccount, requireDriverAuth, type DriverAccount, type DriverEnv } from "../middleware/driverAuth.js";
import { loadDriver, toAccountDto, toDriverDto } from "../services/drivers.js";
import { normalizeArPhone } from "../lib/phone.js";
import { consumeOtp, startOtp } from "../services/otp.js";
import { assertLinkable, linkIdentity, providerList, readLinkToken, signLinkToken, socialAccount, verifyIdToken, type LinkPayload } from "../services/social.js";
import { isDriverReviewPhone } from '../services/review.js';
import { env } from '../env.js';
import { DISPATCH_LOCK } from '../services/dispatch.js';

const SESSION_DAYS = 120;

/** Ingreso a MOVI Conductor: mismo código por SMS que el pasajero, otra cuenta. */
export const driverAuth = new Hono<DriverEnv>();

driverAuth.post("/otp/start", async (c) => {
  const body = parse(z.object({ phone: z.string().min(6).max(24) }), await c.req.json());
  return c.json(await startOtp(body.phone,"MOVI Conductor",clientIp(n=>c.req.header(n))));
});

type AccountRow = { id: string; phone: string | null; status: DriverAccount["status"]; driver_id: string | null; created_at: string; is_review: boolean };

/** Abre la sesión. `verified`: el celular se verificó recién por SMS (solo así puede abrir el otro modo sin otro código). */
async function startDriverSession(row: AccountRow & { is_new: boolean }, device: string | undefined, verified: boolean) {
  const token = newSessionToken();
  let created;try{created=await db()`insert into driver_sessions (account_id, token_hash, device, expires_at, phone_verified_at)
    select ${row.id}, ${sha256(token)}, ${device ?? null}, now() + ${`${SESSION_DAYS} days`}::interval,
      case when ${verified}::boolean then clock_timestamp() end from driver_accounts where id=${row.id} returning id`;
  }catch(e){if((e as any).code==='23503')throw new ApiError(401,'unauthorized','La cuenta cambió. Volvé a ingresar.');throw e;}
  if(!created.length)throw new ApiError(401,'unauthorized','La cuenta cambió. Volvé a ingresar.');

  const account: DriverAccount = {
    id: row.id,
    phone: row.phone,
    status: row.status,
    driverId: row.driver_id,
    createdAt: new Date(row.created_at).toISOString(),
    isReview: row.is_review,
  };
  const driver = row.driver_id ? await loadDriver(row.driver_id) : null;
  return { token, isNew: row.is_new, account: toAccountDto(account), driver: driver ? toDriverDto(driver) : null };
}

/** Cuenta del celular verificado por SMS (la crea si no existe). Con `link` vincula Google o Apple. */
async function signInDriver(phone: string, device: string | undefined, link: LinkPayload | null = null) {
  const [row] = (await db()`
    insert into driver_accounts (phone, is_review) values (${phone}, ${isDriverReviewPhone(phone)})
    on conflict (phone) do update set updated_at = now()
      where not driver_accounts.is_review or ${env.mode === 'demo'}
    returning id, phone, status, driver_id, created_at, is_review, (xmax = 0) as is_new
  `) as (AccountRow & { is_new: boolean })[];
  if (!row) throw new ApiError(500, "account_upsert_failed", "No pudimos crear tu cuenta.");
  if (link) await linkIdentity(link, "driver", row.id);
  return startDriverSession(row, device, true);
}

driverAuth.post("/otp/verify", async (c) => {
  const body = parse(
    z.object({
      phone: z.string(),
      code: z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos"),
      device: z.string().max(120).optional(),
      linkToken: z.string().max(2000).optional(),
    }),
    await c.req.json(),
  );
  // Si viene de Google o Apple, se comprueba antes de gastar el código que el vínculo se pueda hacer.
  const link = body.linkToken ? readLinkToken(body.linkToken) : null;
  if (link) await assertLinkable(link, "driver", normalizeArPhone(body.phone));
  const phone = await consumeOtp(body.phone, body.code);
  return c.json(await signInDriver(phone, body.device, link));
});

/** Ingreso con Google o Apple: misma identidad que en el modo pasajero (ver services/social.ts). */
driverAuth.post("/social", async (c) => {
  const body = parse(
    z.object({
      provider: z.enum(providerList),
      idToken: z.string().min(20).max(4096),
      nonce: z.string().min(8).max(128).optional(),
      firstName: z.string().trim().max(60).optional(),
      lastName: z.string().trim().max(60).optional(),
      device: z.string().max(120).optional(),
    }),
    await c.req.json(),
  );
  const profile = await verifyIdToken(body.provider, body.idToken, body.nonce);
  const firstName = profile.firstName ?? body.firstName ?? null;
  const lastName = profile.lastName ?? body.lastName ?? null;
  const link: LinkPayload = { provider: profile.provider, subject: profile.subject, email: profile.email, firstName, lastName };
  // Identidad ya vinculada: entra directo. Si es nueva y no se exige celular verificado, se crea la cuenta sin celular
  // (pendiente de aprobación; el celular de contacto se pide en el registro).
  const account = await socialAccount("driver", link, !env.requireVerifiedPhone);
  if (account) {
    const [row] = (await db()`select id, phone, status, driver_id, created_at, is_review from driver_accounts where id = ${account.id}`) as AccountRow[];
    if (!row) throw new ApiError(401, "unauthorized", "La cuenta cambió. Volvé a ingresar.");
    // La sesión no verifica ningún celular: no puede abrir el modo pasajero por el atajo de otro SMS.
    return c.json({ status: "signed_in" as const, ...(await startDriverSession({ ...row, is_new: account.created }, body.device, false)) });
  }
  return c.json({ status: "phone_required" as const, linkToken: signLinkToken(link), profile: { firstName, lastName, email: profile.email } });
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
