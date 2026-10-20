import { createPublicKey, createVerify, type KeyObject } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db.js';
import { env } from '../env.js';
import { hmac, safeEqual, sha256 } from '../lib/crypto.js';
import { ApiError, badRequest, conflict } from '../lib/errors.js';

/**
 * Ingreso con Google y Apple. La cuenta sigue siendo del celular verificado por SMS: el proveedor solo confirma
 * quién es la persona. La primera vez se verifica el celular y se vincula la identidad (`auth_identities`);
 * las siguientes entra directo. Nunca se confía en datos que el cliente declare: solo en el token firmado.
 */
export type Provider = 'google' | 'apple';
export const providerList = ['google', 'apple'] as const;

export type SocialProfile = { provider: Provider; subject: string; email: string | null; firstName: string | null; lastName: string | null };
type Jwk = { kid?: string; kty?: string; n?: string; e?: string; [key: string]: unknown };
type JwksFetcher = (url: string) => Promise<{ keys: Jwk[] }>;

const JWKS_URL: Record<Provider, string> = {
  google: 'https://www.googleapis.com/oauth2/v3/certs',
  apple: 'https://appleid.apple.com/auth/keys',
};
const ISSUERS: Record<Provider, string[]> = {
  google: ['https://accounts.google.com', 'accounts.google.com'],
  apple: ['https://appleid.apple.com'],
};
const KEY_TTL_MS = 60 * 60 * 1000;
const REFRESH_MIN_MS = 60 * 1000;
/** Clave de pruebas: solo existe fuera de producción y demo (el entorno lo rechaza). */
export const TEST_KID = 'movi-test';

const invalid = () => new ApiError(401, 'social_token_invalid', 'No pudimos verificar tu cuenta. Probá de nuevo.');
const expired = () => new ApiError(401, 'social_token_expired', 'La verificación venció. Probá de nuevo.');

export const audiencesFor = (provider: Provider) => (provider === 'google' ? env.social.googleClientIds : env.social.appleClientIds);
export const providersEnabled = () => ({ google: audiencesFor('google').length > 0, apple: audiencesFor('apple').length > 0 });

// ---------- Claves públicas de cada proveedor (con caché; se puede reemplazar en pruebas) ----------
const defaultFetcher: JwksFetcher = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('jwks ' + response.status);
  const body = (await response.json()) as { keys?: Jwk[] };
  if (!Array.isArray(body.keys)) throw new Error('jwks inválido');
  return { keys: body.keys };
};
let fetcher: JwksFetcher = defaultFetcher;
const cache = new Map<Provider, { keys: Map<string, KeyObject>; at: number }>();
const lastRefresh = new Map<Provider, number>();
let testKey: KeyObject | null = null;

/** Solo para pruebas: reemplaza la descarga de claves y vacía la caché. */
export function setJwksFetcherForTests(next: JwksFetcher | null) {
  fetcher = next ?? defaultFetcher;
  cache.clear();
  lastRefresh.clear();
}

async function refresh(provider: Provider) {
  lastRefresh.set(provider, Date.now());
  try {
    const { keys } = await fetcher(JWKS_URL[provider]);
    const map = new Map<string, KeyObject>();
    for (const jwk of keys) {
      if (jwk.kty !== 'RSA' || typeof jwk.kid !== 'string') continue;
      try {
        map.set(jwk.kid, createPublicKey({ key: jwk as never, format: 'jwk' }));
      } catch {
        // clave que no se puede leer: se ignora
      }
    }
    cache.set(provider, { keys: map, at: Date.now() });
  } catch {
    throw new ApiError(503, 'social_unavailable', 'No pudimos contactar al proveedor. Probá de nuevo en un momento.');
  }
}

async function signingKey(provider: Provider, kid: string): Promise<KeyObject | null> {
  if (kid === TEST_KID) {
    if (!env.social.testPublicKey) return null;
    testKey ??= createPublicKey(env.social.testPublicKey);
    return testKey;
  }
  const cached = cache.get(provider);
  if (!cached || Date.now() - cached.at > KEY_TTL_MS) await refresh(provider);
  let found = cache.get(provider)?.keys.get(kid) ?? null;
  // Clave desconocida: el proveedor pudo rotarlas. Se vuelve a pedir, como mucho una vez por minuto.
  if (!found && Date.now() - (lastRefresh.get(provider) ?? 0) > REFRESH_MIN_MS) {
    await refresh(provider);
    found = cache.get(provider)?.keys.get(kid) ?? null;
  }
  return found;
}

// ---------- Verificación del token de identidad ----------
const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
const clean = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 60) : null);
const base64url = /^[A-Za-z0-9_-]+$/;

export type VerifyOptions = {
  /** Audiencias aceptadas en lugar de las de la app (el panel de operación tiene su propio ID de cliente web). */
  audiences?: string[];
  /** Antigüedad máxima del token en segundos (`iat`): corta la reutilización de un token interceptado. */
  maxAgeS?: number;
};

export async function verifyIdToken(provider: Provider, idToken: string, nonce?: string, options: VerifyOptions = {}): Promise<SocialProfile> {
  const audiences = options.audiences ?? audiencesFor(provider);
  if (!audiences.length) throw new ApiError(501, 'social_not_configured', 'Este tipo de ingreso todavía no está disponible.');
  const parts = idToken.split('.');
  if (parts.length !== 3 || parts.some((p) => !base64url.test(p))) throw invalid();
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = decode(parts[0]!);
    payload = decode(parts[1]!);
  } catch {
    throw invalid();
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw invalid();
  const key = await signingKey(provider, header.kid);
  if (!key) throw invalid();
  const signed = createVerify('RSA-SHA256').update(parts[0] + '.' + parts[1]).verify(key, Buffer.from(parts[2]!, 'base64url'));
  if (!signed) throw invalid();

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.iss !== 'string' || !ISSUERS[provider].includes(payload.iss)) throw invalid();
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.some((a) => typeof a === 'string' && audiences.includes(a))) throw invalid();
  if (typeof payload.exp !== 'number') throw invalid();
  if (payload.exp < now - 30) throw expired();
  if (typeof payload.iat === 'number' && payload.iat > now + 120) throw invalid();
  if (options.maxAgeS !== undefined && (typeof payload.iat !== 'number' || now - payload.iat > options.maxAgeS)) throw expired();
  const subject = typeof payload.sub === 'string' ? payload.sub : '';
  if (!subject || subject.length > 255) throw invalid();
  if (nonce) {
    const claim = payload.nonce;
    if (typeof claim !== 'string' || !(safeEqual(claim, nonce) || safeEqual(claim, sha256(nonce)))) throw invalid();
  }

  const verified = payload.email_verified === true || payload.email_verified === 'true';
  const email = typeof payload.email === 'string' && verified && payload.email.length <= 254 ? payload.email.toLowerCase() : null;
  return { provider, subject, email, firstName: clean(payload.given_name), lastName: clean(payload.family_name) };
}

// ---------- Paso intermedio: identidad confirmada, falta verificar el celular ----------
const LINK_TTL_S = 15 * 60;
const linkSchema = z.object({
  provider: z.enum(providerList),
  subject: z.string().min(1).max(255),
  email: z.string().max(254).nullable(),
  firstName: z.string().max(60).nullable(),
  lastName: z.string().max(60).nullable(),
  exp: z.number(),
});
export type LinkPayload = Omit<z.infer<typeof linkSchema>, 'exp'>;
const linkInvalid = () => badRequest('El paso anterior venció. Volvé a elegir cómo ingresar.', 'link_token_invalid');

/** Firmado por la API: el cliente no puede armarlo ni cambiarlo. */
export function signLinkToken(link: LinkPayload, nowS = Math.floor(Date.now() / 1000)) {
  const body = Buffer.from(JSON.stringify({ ...link, exp: nowS + LINK_TTL_S })).toString('base64url');
  return 'l1.' + body + '.' + hmac('social-link:' + body);
}

export function readLinkToken(token: string, nowS = Math.floor(Date.now() / 1000)): LinkPayload {
  const [version, body, signature, extra] = token.split('.');
  if (version !== 'l1' || !body || !signature || extra !== undefined) throw linkInvalid();
  if (!safeEqual(signature, hmac('social-link:' + body))) throw linkInvalid();
  let parsed: z.infer<typeof linkSchema>;
  try {
    parsed = linkSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
  } catch {
    throw linkInvalid();
  }
  if (parsed.exp < nowS) throw linkInvalid();
  const { exp: _exp, ...link } = parsed;
  return link;
}

// ---------- Identidades vinculadas (cuelgan de la cuenta de cada modo, no del celular) ----------
export type Mode = 'rider' | 'driver';

const providerName = (provider: Provider) => (provider === 'google' ? 'Google' : 'Apple');

/**
 * Cuenta del modo para esta identidad. Si ya estaba vinculada, la devuelve. Si no y `create` es verdadero, crea una cuenta
 * SIN celular y la vincula (así se registra solo con Google o Apple). Con `create` en falso (cuando se exige celular
 * verificado) devuelve null: la persona tiene que verificar el celular primero. Es atómico por identidad.
 */
export async function socialAccount(mode: Mode, link: LinkPayload, create: boolean): Promise<{ id: string; created: boolean } | null> {
  const { provider, subject, email, firstName, lastName } = link;
  const key = 'social:' + provider + ':' + subject;
  const sql = db();
  const [, rows] =
    mode === 'rider'
      ? await sql.transaction((q) => [
          q`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
          q`with found as (
              select i.user_id as id from auth_identities i where i.provider = ${provider} and i.subject = ${subject} and i.user_id is not null
            ), made as (
              insert into users (first_name, last_name, email)
              select ${firstName}, ${lastName}, ${email} where ${create}::boolean and not exists (select 1 from found) returning id
            ), tie as (
              insert into auth_identities (provider, subject, email, user_id) select ${provider}, ${subject}, ${email}, id from made
              on conflict (provider, subject) do update set user_id = excluded.user_id, email = coalesce(auth_identities.email, excluded.email)
                where auth_identities.user_id is null
              returning 1
            ) select id, false as created from found union all select id, true as created from made`,
        ])
      : await sql.transaction((q) => [
          q`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
          q`with found as (
              select i.driver_account_id as id from auth_identities i where i.provider = ${provider} and i.subject = ${subject} and i.driver_account_id is not null
            ), made as (
              insert into driver_accounts (is_review) select false where ${create}::boolean and not exists (select 1 from found) returning id
            ), tie as (
              insert into auth_identities (provider, subject, email, driver_account_id) select ${provider}, ${subject}, ${email}, id from made
              on conflict (provider, subject) do update set driver_account_id = excluded.driver_account_id, email = coalesce(auth_identities.email, excluded.email)
                where auth_identities.driver_account_id is null
              returning 1
            ) select id, false as created from found union all select id, true as created from made`,
        ]);
  const row = (rows as { id: string; created: boolean }[] | undefined)?.[0];
  return row ? { id: row.id, created: row.created } : null;
}

/** Antes de gastar el código por SMS: avisa si el vínculo con ese celular no se puede hacer. */
export async function assertLinkable(link: LinkPayload, mode: Mode, phone: string) {
  const label = providerName(link.provider);
  const sql = db();
  const owner = (
    mode === 'rider'
      ? await sql`select a.phone from auth_identities i join users a on a.id = i.user_id where i.provider = ${link.provider} and i.subject = ${link.subject}`
      : await sql`select a.phone from auth_identities i join driver_accounts a on a.id = i.driver_account_id where i.provider = ${link.provider} and i.subject = ${link.subject}`
  ) as { phone: string | null }[];
  if (owner[0] && owner[0].phone !== phone) throw conflict('Esa cuenta de ' + label + ' ya está vinculada a otro celular.', 'identity_in_use');
  const other = (
    mode === 'rider'
      ? await sql`select i.subject from auth_identities i join users a on a.id = i.user_id where a.phone = ${phone} and i.provider = ${link.provider}`
      : await sql`select i.subject from auth_identities i join driver_accounts a on a.id = i.driver_account_id where a.phone = ${phone} and i.provider = ${link.provider}`
  ) as { subject: string }[];
  if (other[0] && other[0].subject !== link.subject) throw conflict('Este celular ya tiene otra cuenta de ' + label + ' vinculada.', 'identity_conflict');
}

/** Vincula la identidad a la cuenta (recién creada o encontrada por su celular verificado). */
export async function linkIdentity(link: LinkPayload, mode: Mode, accountId: string) {
  const sql = db();
  try {
    const rows =
      mode === 'rider'
        ? await sql`insert into auth_identities (provider, subject, email, user_id) values (${link.provider}, ${link.subject}, ${link.email}, ${accountId})
            on conflict (provider, subject) do update set user_id = excluded.user_id, email = coalesce(auth_identities.email, excluded.email)
              where auth_identities.user_id is null or auth_identities.user_id = excluded.user_id
            returning 1`
        : await sql`insert into auth_identities (provider, subject, email, driver_account_id) values (${link.provider}, ${link.subject}, ${link.email}, ${accountId})
            on conflict (provider, subject) do update set driver_account_id = excluded.driver_account_id, email = coalesce(auth_identities.email, excluded.email)
              where auth_identities.driver_account_id is null or auth_identities.driver_account_id = excluded.driver_account_id
            returning 1`;
    if (!rows.length) throw conflict('Esa cuenta de ' + providerName(link.provider) + ' ya está vinculada a otra cuenta.', 'identity_in_use');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === '23505') {
      throw conflict('Esta cuenta ya tiene otra cuenta de ' + providerName(link.provider) + ' vinculada.', 'identity_conflict');
    }
    throw error;
  }
}
