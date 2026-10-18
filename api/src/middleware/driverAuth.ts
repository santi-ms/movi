import { createMiddleware } from "hono/factory";
import { db } from "../db.js";
import { sha256 } from "../lib/crypto.js";
import { ApiError, unauthorized } from "../lib/errors.js";

export type DriverAccount = {
  id: string;
  phone: string;
  status: "pending" | "approved" | "suspended";
  driverId: string | null;
  createdAt: string;
};

export type DriverEnv = { Variables: { account: DriverAccount | null; driverSessionId: string | null } };

type Row = {
  session_id: string;
  id: string;
  phone: string;
  status: DriverAccount["status"];
  driver_id: string | null;
  created_at: string | Date;
};

/** Sesión de la app MOVI Conductor (tabla driver_sessions, separada de la del pasajero). */
export const requireDriverAuth = createMiddleware<DriverEnv>(async (c, next) => {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) throw unauthorized();
  const rows = (await db()`
    update driver_sessions s set last_seen_at = now()
    from driver_accounts a
    where s.token_hash = ${sha256(token)} and s.revoked_at is null and s.expires_at > now() and a.id = s.account_id
    returning s.id as session_id, a.id, a.phone, a.status, a.driver_id, a.created_at
  `) as Row[];
  const r = rows[0];
  if (!r) throw unauthorized();
  c.set("driverSessionId", r.session_id);
  c.set("account", {
    id: r.id,
    phone: r.phone,
    status: r.status,
    driverId: r.driver_id,
    createdAt: new Date(r.created_at).toISOString(),
  });
  await next();
});

export function currentAccount(c: { get: (key: "account") => DriverAccount | null }) {
  const account = c.get("account");
  if (!account) throw unauthorized();
  return account;
}

/** Para operar (en línea, pedidos, viajes) hace falta ficha completa y cuenta aprobada. */
export function operationalDriverId(account: DriverAccount): string {
  if (!account.driverId) throw new ApiError(409, "signup_required", "Completá tus datos y los de tu vehículo.");
  if (account.status === "pending") throw new ApiError(403, "driver_pending", "Estamos revisando tus datos. Te avisamos cuando puedas manejar.");
  if (account.status === "suspended") throw new ApiError(403, "driver_suspended", "Tu cuenta está suspendida. Escribinos a soporte.");
  return account.driverId;
}
