import {clientIp} from '../services/usage.js';
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { newSessionToken, sha256 } from "../lib/crypto.js";
import { ApiError, parse } from "../lib/errors.js";
import { normalizeArPhone } from "../lib/phone.js";
import { requireAuth, type AppEnv } from "../middleware/auth.js";
import { consumeOtp, startOtp } from "../services/otp.js";
import { smsEnabled } from "../services/sms.js";
import { isDriverReviewPhone } from '../services/review.js';
import { assertLinkable, linkIdentity, providerList, providersEnabled, readLinkToken, signLinkToken, socialAccount, verifyIdToken, type LinkPayload } from '../services/social.js';
import { env } from '../env.js';

const SESSION_DAYS = 120;

export const auth = new Hono<AppEnv>();

auth.post("/otp/start", async (c) => {
  const body = parse(z.object({ phone: z.string().min(6).max(24) }), await c.req.json());
  return c.json(await startOtp(body.phone,'MOVI',clientIp(n=>c.req.header(n))));
});

type UserRow = {
  id: string;
  phone: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  rating: string;
  created_at: string;
  is_new: boolean;
};

/** Abre la sesión. `verified`: el celular se verificó recién por SMS (solo así puede abrir el otro modo sin otro código). */
async function startPassengerSession(user: UserRow, device: string | undefined, verified: boolean) {
  const token = newSessionToken();
  let created;try{created=await db()`insert into sessions (user_id, token_hash, device, expires_at, phone_verified_at)
    select ${user.id}, ${sha256(token)}, ${device ?? null}, now() + ${`${SESSION_DAYS} days`}::interval,
      case when ${verified}::boolean then clock_timestamp() end from users where id=${user.id} returning id`;
  }catch(e){if((e as any).code==='23503')throw new ApiError(401,'unauthorized','La cuenta cambió. Volvé a ingresar.');throw e;}
  if(!created.length)throw new ApiError(401,'unauthorized','La cuenta cambió. Volvé a ingresar.');
  return {
    token,
    isNew: user.is_new || !user.first_name,
    user: {
      id: user.id,
      phone: user.phone,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      rating: Number(user.rating),
      createdAt: new Date(user.created_at).toISOString(),
    },
  };
}

/** Cuenta del celular verificado por SMS (la crea si no existe). Con `link` vincula Google/Apple y completa los datos vacíos. */
async function signInPassenger(phone: string, device: string | undefined, link: LinkPayload | null) {
  const [found] = (await db()`
    insert into users (phone, is_review) values (${phone}, ${isDriverReviewPhone(phone)})
    on conflict (phone) do update set updated_at = now()
      where not users.is_review or ${env.mode === 'demo'}
    returning id, phone, first_name, last_name, email, rating, created_at, (xmax = 0) as is_new
  `) as UserRow[];
  if (!found) throw new ApiError(500, "user_upsert_failed", "No pudimos crear tu cuenta.");
  let user = found;
  if (link) {
    await linkIdentity(link, 'rider', user.id);
    const [filled] = (await db()`
      update users set first_name = coalesce(first_name, ${link.firstName}), last_name = coalesce(last_name, ${link.lastName}),
        email = coalesce(email, ${link.email})
      where id = ${user.id} returning first_name, last_name, email
    `) as Pick<UserRow, "first_name" | "last_name" | "email">[];
    if (filled) user = { ...user, ...filled };
  }
  return startPassengerSession(user, device, true);
}

auth.post("/otp/verify", async (c) => {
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
  if (link) await assertLinkable(link, 'rider', normalizeArPhone(body.phone));
  const phone = await consumeOtp(body.phone, body.code);
  return c.json(await signInPassenger(phone, body.device, link));
});

const socialInput = z.object({
  provider: z.enum(providerList),
  idToken: z.string().min(20).max(4096),
  nonce: z.string().min(8).max(128).optional(),
  // Apple entrega el nombre solo la primera vez y fuera del token: se acepta como dato a confirmar, nunca para identificar.
  firstName: z.string().trim().max(60).optional(),
  lastName: z.string().trim().max(60).optional(),
  device: z.string().max(120).optional(),
});

/**
 * Qué formas de ingreso hay: Google y Apple (si están configurados), si el ingreso por celular funciona (hay SMS, o es
 * desarrollo o demo con teléfonos autorizados) y si el celular verificado es obligatorio para una cuenta nueva.
 */
auth.get("/providers", (c) =>
  c.json({ ...providersEnabled(), phone: smsEnabled() || env.otpDevMode || env.mode === "demo", phoneRequired: env.requireVerifiedPhone }),
);

auth.post("/social", async (c) => {
  const body = parse(socialInput, await c.req.json());
  const profile = await verifyIdToken(body.provider, body.idToken, body.nonce);
  const firstName = profile.firstName ?? body.firstName ?? null;
  const lastName = profile.lastName ?? body.lastName ?? null;
  const link: LinkPayload = { provider: profile.provider, subject: profile.subject, email: profile.email, firstName, lastName };
  // Identidad ya vinculada: entra directo. Si es nueva y no se exige celular verificado, se crea la cuenta sin celular.
  const account = await socialAccount('rider', link, !env.requireVerifiedPhone);
  if (account) {
    const [user] = (await db()`select id, phone, first_name, last_name, email, rating, created_at from users where id = ${account.id}`) as Omit<UserRow, 'is_new'>[];
    if (!user) throw new ApiError(401, "unauthorized", "La cuenta cambió. Volvé a ingresar.");
    // La sesión no verifica ningún celular: no puede abrir el modo conductor por el atajo de otro SMS.
    return c.json({ status: "signed_in" as const, ...(await startPassengerSession({ ...user, is_new: account.created }, body.device, false)) });
  }
  return c.json({ status: "phone_required" as const, linkToken: signLinkToken(link), profile: { firstName, lastName, email: profile.email } });
});

auth.post("/logout", requireAuth, async (c) => {
  await db()`update sessions set revoked_at = now() where id = ${c.get("sessionId")}`;
  return c.json({ ok: true });
});
