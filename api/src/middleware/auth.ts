import { createMiddleware } from "hono/factory";
import { db } from "../db.js";
import { env } from '../env.js';
import { sha256 } from "../lib/crypto.js";
import { unauthorized } from "../lib/errors.js";

export type AuthUser = {
  id: string;
  phone: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  rating: number;
  createdAt: string;
};

export type AppEnv = { Variables: { user: AuthUser | null; sessionId: string | null } };

type Row = {
  session_id: string;
  id: string;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  rating: string;
  created_at: string | Date;
};

async function userFromHeader(header: string | undefined) {
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) return null;
  const rows = (await db()`
    update sessions s set last_seen_at = now()
    from users u
    where s.token_hash = ${sha256(token)} and s.revoked_at is null and s.expires_at > now() and u.id = s.user_id
      and (not u.is_review or ${env.mode === 'demo'})
      and (${env.mode !== 'demo'} or u.phone = any(${env.demoPhones}::text[]))
      and (${env.mode !== 'demo'} or u.phone = any(${env.demoPhones}::text[]))
    returning s.id as session_id, u.id, u.phone, u.first_name, u.last_name, u.email, u.rating, u.created_at
  `) as Row[];
  const r = rows[0];
  if (!r) return null;
  return {
    sessionId: r.session_id,
    user: {
      id: r.id,
      phone: r.phone,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      rating: Number(r.rating),
      createdAt: new Date(r.created_at).toISOString(),
    } satisfies AuthUser,
  };
}

export const optionalAuth = createMiddleware<AppEnv>(async (c, next) => {
  const found = await userFromHeader(c.req.header("Authorization"));
  c.set("user", found?.user ?? null);
  c.set("sessionId", found?.sessionId ?? null);
  await next();
});

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const found = await userFromHeader(c.req.header("Authorization"));
  if (!found) throw unauthorized();
  c.set("user", found.user);
  c.set("sessionId", found.sessionId);
  await next();
});

export function currentUser(c: { get: (key: "user") => AuthUser | null }) {
  const user = c.get("user");
  if (!user) throw unauthorized();
  return user;
}
