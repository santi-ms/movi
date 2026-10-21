import { randomBytes } from 'node:crypto';
import { z } from 'zod';

import { db } from '../db.js';
import { env } from '../env.js';
import { sha256 } from '../lib/crypto.js';
import { ApiError, conflict } from '../lib/errors.js';
import { openToken, sealToken } from '../lib/seal.js';
import { DISPATCH_LOCK } from './dispatch.js';

/**
 * Mercado Pago como Marketplace (docs/MERCADOPAGO.md): el conductor conecta su cuenta con OAuth, el cobro se crea con su token y
 * lleva la comisión de MOVI como `marketplace_fee`. Sin MP_APP_ID y MP_CLIENT_SECRET el cobro sigue siendo el de una sola cuenta.
 */
export const splitEnabled = () => Boolean(env.mpAppId && env.mpClientSecret);

export const redirectUri = () => `${env.publicBaseUrl.endsWith('/') ? env.publicBaseUrl.slice(0, -1) : env.publicBaseUrl}/v1/mp/oauth/callback`;

const REFRESH_BEFORE_MS = 7 * 24 * 3600 * 1000;

const tokenSchema = z.object({
  access_token: z.string().min(10).max(500),
  refresh_token: z.string().min(10).max(500),
  user_id: z.union([z.number().int().positive(), z.string().regex(/^[0-9]{1,20}$/)]).transform(String),
  expires_in: z.number().int().positive().max(1_000_000_000),
});

async function oauthToken(body: Record<string, string>) {
  let res: Response;
  try {
    res = await globalThis.fetch('https://api.mercadopago.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new ApiError(502, 'mp_oauth_failed', 'No pudimos hablar con Mercado Pago. Probá de nuevo.');
  }
  if (!res.ok) throw new ApiError(502, 'mp_oauth_failed', 'Mercado Pago no aceptó la conexión. Probá de nuevo.');
  const parsed = tokenSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ApiError(502, 'mp_oauth_failed', 'Mercado Pago respondió algo inesperado. Probá de nuevo.');
  return parsed.data;
}

/** Enlace de autorización de Mercado Pago para el conductor. El `state` va una sola vez, atado a su cuenta, y se guarda con hash. */
export async function startOAuth(accountId: string) {
  if (!splitEnabled()) throw new ApiError(501, 'mp_not_configured', 'Mercado Pago todavía no está activado.');
  const state = randomBytes(24).toString('base64url');
  await db().transaction((q) => [
    q`delete from mp_oauth_states where expires_at < now() or driver_account_id = ${accountId}::uuid`,
    q`insert into mp_oauth_states(state_hash, driver_account_id, expires_at) values (${sha256(state)}, ${accountId}::uuid, now() + interval '15 minutes')`,
  ]);
  const params = new URLSearchParams({ client_id: env.mpAppId, response_type: 'code', platform_id: 'mp', redirect_uri: redirectUri(), state });
  return { url: `https://auth.mercadopago.com.ar/authorization?${params}` };
}

/** Vuelta de Mercado Pago: consume el `state`, cambia el código por los tokens y los guarda cifrados. */
export async function finishOAuth(code: string, state: string) {
  if (!splitEnabled()) throw new ApiError(501, 'mp_not_configured', 'Mercado Pago todavía no está activado.');
  const rows = await db()`delete from mp_oauth_states where state_hash = ${sha256(state)} and expires_at > now() returning driver_account_id`;
  const row = rows[0];
  if (!row) throw new ApiError(400, 'mp_state_invalid', 'El enlace de conexión venció. Volvé a la app y probá de nuevo.');
  const t = await oauthToken({ client_id: env.mpAppId, client_secret: env.mpClientSecret, code, redirect_uri: redirectUri(), grant_type: 'authorization_code' });
  try {
    await db()`insert into driver_mp_accounts(driver_account_id, mp_user_id, access_token_enc, refresh_token_enc, expires_at)
      values (${row.driver_account_id}::uuid, ${t.user_id}, ${sealToken(t.access_token)}, ${sealToken(t.refresh_token)}, now() + ${t.expires_in} * interval '1 second')
      on conflict (driver_account_id) do update set mp_user_id = excluded.mp_user_id, access_token_enc = excluded.access_token_enc,
        refresh_token_enc = excluded.refresh_token_enc, expires_at = excluded.expires_at, connected_at = now(), refreshed_at = null`;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw conflict('Esa cuenta de Mercado Pago ya está conectada a otro conductor.', 'mp_account_taken');
    throw e;
  }
}

/** Token del conductor para cobrar. Se renueva cuando faltan menos de 7 días para que venza. */
export async function driverAccessToken(accountId: string): Promise<{ token: string; mpUserId: string }> {
  const [row] = await db()`select mp_user_id, access_token_enc, refresh_token_enc, expires_at from driver_mp_accounts where driver_account_id = ${accountId}::uuid`;
  if (!row) throw conflict('El conductor no tiene Mercado Pago conectado.', 'driver_mp_missing');
  const expiresAt = new Date(row.expires_at as string).getTime();
  if (expiresAt - Date.now() > REFRESH_BEFORE_MS) return { token: openToken(row.access_token_enc as string), mpUserId: row.mp_user_id as string };
  try {
    const t = await oauthToken({ client_id: env.mpAppId, client_secret: env.mpClientSecret, grant_type: 'refresh_token', refresh_token: openToken(row.refresh_token_enc as string) });
    const updated = await db()`update driver_mp_accounts set access_token_enc = ${sealToken(t.access_token)}, refresh_token_enc = ${sealToken(t.refresh_token)},
      expires_at = now() + ${t.expires_in} * interval '1 second', refreshed_at = now()
      where driver_account_id = ${accountId}::uuid and refresh_token_enc = ${row.refresh_token_enc as string} returning mp_user_id`;
    if (updated.length) return { token: t.access_token, mpUserId: row.mp_user_id as string };
    // Otra solicitud lo renovó antes: se usa lo guardado.
    const [again] = await db()`select mp_user_id, access_token_enc from driver_mp_accounts where driver_account_id = ${accountId}::uuid`;
    if (again) return { token: openToken(again.access_token_enc as string), mpUserId: again.mp_user_id as string };
  } catch {
    if (expiresAt > Date.now()) return { token: openToken(row.access_token_enc as string), mpUserId: row.mp_user_id as string };
  }
  throw conflict('El conductor tiene que volver a conectar Mercado Pago.', 'driver_mp_expired');
}

/** Estado de la conexión para la pantalla del conductor. Nunca devuelve tokens. */
export async function mpStatus(accountId: string) {
  const [row] = await db()`select mp_user_id, connected_at from driver_mp_accounts where driver_account_id = ${accountId}::uuid`;
  return {
    configured: splitEnabled(),
    connected: Boolean(row),
    connectedAt: row ? new Date(row.connected_at as string).toISOString() : null,
    account: row ? `…${String(row.mp_user_id).slice(-4)}` : null,
  };
}

/** Desconectar: no se puede con un viaje de Mercado Pago en curso o sin cobrar (el cobro iría a una cuenta que ya no está). */
export async function disconnectMp(accountId: string) {
  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK}, 0))`,
    q`delete from driver_mp_accounts m where m.driver_account_id = ${accountId}::uuid and not exists(
        select 1 from rides r join driver_accounts a on a.driver_id = r.driver_id where a.id = m.driver_account_id and r.payment_method = 'mercadopago'
          and (r.status in ('accepted', 'arrived', 'in_progress') or (r.status = 'completed' and r.payment_status not in ('paid', 'refunded', 'charged_back')))) returning driver_account_id`,
    q`select 1 from driver_mp_accounts where driver_account_id = ${accountId}::uuid`,
  ]);
  if (result[2]?.length) throw conflict('Tenés un viaje con Mercado Pago en curso o sin cobrar. Esperá a que termine para desconectar tu cuenta.', 'mp_ride_pending');
}
