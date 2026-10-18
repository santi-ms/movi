import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { newSessionToken, sha256 } from "../lib/crypto.js";
import { ApiError, parse } from "../lib/errors.js";
import { requireAuth, type AppEnv } from "../middleware/auth.js";
import { consumeOtp, startOtp } from "../services/otp.js";
import { isDriverReviewPhone } from '../services/review.js';
import { env } from '../env.js';

const SESSION_DAYS = 120;

export const auth = new Hono<AppEnv>();

auth.post("/otp/start", async (c) => {
  const body = parse(z.object({ phone: z.string().min(6).max(24) }), await c.req.json());
  return c.json(await startOtp(body.phone));
});

auth.post("/otp/verify", async (c) => {
  const body = parse(
    z.object({ phone: z.string(), code: z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos"), device: z.string().max(120).optional() }),
    await c.req.json(),
  );
  const phone = await consumeOtp(body.phone, body.code);

  const [user] = (await db()`
    insert into users (phone, is_review) values (${phone}, ${isDriverReviewPhone(phone)})
    on conflict (phone) do update set updated_at = now()
      where not users.is_review or ${env.mode === 'demo'}
    returning id, phone, first_name, last_name, email, rating, created_at, (xmax = 0) as is_new
  `) as {
    id: string;
    phone: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    rating: string;
    created_at: string;
    is_new: boolean;
  }[];
  if (!user) throw new ApiError(500, "user_upsert_failed", "No pudimos crear tu cuenta.");

  const token = newSessionToken();
  await db()`insert into sessions (user_id, token_hash, device, expires_at, phone_verified_at)
    values (${user.id}, ${sha256(token)}, ${body.device ?? null}, now() + ${`${SESSION_DAYS} days`}::interval, clock_timestamp())`;

  return c.json({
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
  });
});

auth.post("/logout", requireAuth, async (c) => {
  await db()`update sessions set revoked_at = now() where id = ${c.get("sessionId")}`;
  return c.json({ ok: true });
});
