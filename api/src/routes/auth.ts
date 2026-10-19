import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { newSessionToken, sha256 } from "../lib/crypto.js";
import { ApiError, parse } from "../lib/errors.js";
import { normalizeArPhone } from "../lib/phone.js";
import { requireAuth, type AppEnv } from "../middleware/auth.js";
import { consumeOtp, startOtp } from "../services/otp.js";
import { isDriverReviewPhone } from '../services/review.js';
import { assertLinkable, linkIdentity, phoneForIdentity, providerList, providersEnabled, readLinkToken, signLinkToken, verifyIdToken, type LinkPayload } from '../services/social.js';
import { env } from '../env.js';

const SESSION_DAYS = 120;

export const auth = new Hono<AppEnv>();

auth.post("/otp/start", async (c) => {
  const body = parse(z.object({ phone: z.string().min(6).max(24) }), await c.req.json());
  return c.json(await startOtp(body.phone));
});

type UserRow = {
  id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  rating: string;
  created_at: string;
  is_new: boolean;
};

/**
 * Crea o recupera la cuenta del celular y abre una sesión. `verified` indica que el celular se verificó recién
 * por SMS: solo así la sesión puede abrir el otro modo sin otro código. Con `link` se completan los datos vacíos.
 */
async function signInPassenger(phone: string, device: string | undefined, verified: boolean, link: LinkPayload | null) {
  const [found] = (await db()`
    insert into users (phone, is_review) values (${phone}, ${isDriverReviewPhone(phone)})
    on conflict (phone) do update set updated_at = now()
      where not users.is_review or ${env.mode === 'demo'}
    returning id, phone, first_name, last_name, email, rating, created_at, (xmax = 0) as is_new
  `) as UserRow[];
  if (!found) throw new ApiError(500, "user_upsert_failed", "No pudimos crear tu cuenta.");
  let user = found;
  if (link) {
    const [filled] = (await db()`
      update users set first_name = coalesce(first_name, ${link.firstName}), last_name = coalesce(last_name, ${link.lastName}),
        email = coalesce(email, ${link.email})
      where id = ${user.id} returning first_name, last_name, email
    `) as Pick<UserRow, "first_name" | "last_name" | "email">[];
    if (filled) user = { ...user, ...filled };
  }

  const token = newSessionToken();
  await db()`insert into sessions (user_id, token_hash, device, expires_at, phone_verified_at)
    values (${user.id}, ${sha256(token)}, ${device ?? null}, now() + ${`${SESSION_DAYS} days`}::interval,
      case when ${verified}::boolean then clock_timestamp() end)`;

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
  if (link) await assertLinkable(link, normalizeArPhone(body.phone));
  const phone = await consumeOtp(body.phone, body.code);
  if (link) await linkIdentity(link, phone);
  return c.json(await signInPassenger(phone, body.device, true, link));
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

/** Qué formas de ingreso con cuenta externa están disponibles (la app esconde las que no). */
auth.get("/providers", (c) => c.json(providersEnabled()));

auth.post("/social", async (c) => {
  const body = parse(socialInput, await c.req.json());
  const profile = await verifyIdToken(body.provider, body.idToken, body.nonce);
  const phone = await phoneForIdentity(profile.provider, profile.subject);
  // Identidad conocida: entra directo (sin SMS; la sesión no puede abrir el modo conductor sin verificar el celular).
  if (phone) return c.json({ status: "signed_in" as const, ...(await signInPassenger(phone, body.device, false, null)) });
  const firstName = profile.firstName ?? body.firstName ?? null;
  const lastName = profile.lastName ?? body.lastName ?? null;
  const linkToken = signLinkToken({ provider: profile.provider, subject: profile.subject, email: profile.email, firstName, lastName });
  return c.json({ status: "phone_required" as const, linkToken, profile: { firstName, lastName, email: profile.email } });
});

auth.post("/logout", requireAuth, async (c) => {
  await db()`update sessions set revoked_at = now() where id = ${c.get("sessionId")}`;
  return c.json({ ok: true });
});
