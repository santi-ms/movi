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

export async function verifyIdToken(provider: Provider, idToken: string, nonce?: string): Promise<SocialProfile> {
  const audiences = audiencesFor(provider);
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

// ---------- Identidades vinculadas ----------
export async function phoneForIdentity(provider: Provider, subject: string): Promise<string | null> {
  const [row] = (await db()`select phone from auth_identities where provider = ${provider} and subject = ${subject}`) as { phone: string }[];
  return row?.phone ?? null;
}

const providerName = (provider: Provider) => (provider === 'google' ? 'Google' : 'Apple');

/** Antes de gastar el código por SMS: avisa si el vínculo no se puede hacer. */
export async function assertLinkable(link: LinkPayload, phone: string) {
  const label = providerName(link.provider);
  const [taken] = (await db()`select phone from auth_identities where provider = ${link.provider} and subject = ${link.subject}`) as { phone: string }[];
  if (taken && taken.phone !== phone) throw conflict('Esa cuenta de ' + label + ' ya está vinculada a otro celular.', 'identity_in_use');
  const [other] = (await db()`select subject from auth_identities where provider = ${link.provider} and phone = ${phone}`) as { subject: string }[];
  if (other && other.subject !== link.subject) throw conflict('Este celular ya tiene otra cuenta de ' + label + ' vinculada.', 'identity_conflict');
}

export async function linkIdentity(link: LinkPayload, phone: string) {
  await assertLinkable(link, phone);
  try {
    await db()`insert into auth_identities (provider, subject, phone, email) values (${link.provider}, ${link.subject}, ${phone}, ${link.email})
      on conflict (provider, subject) do nothing`;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === '23505') {
      throw conflict('Este celular ya tiene otra cuenta de ' + providerName(link.provider) + ' vinculada.', 'identity_conflict');
    }
    throw error;
  }
}
