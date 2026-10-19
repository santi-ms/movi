import assert from 'node:assert/strict';
import { createHash, createSign, generateKeyPairSync } from 'node:crypto';
import test from 'node:test';

process.env.GOOGLE_CLIENT_IDS = '123456789-abcdef.apps.googleusercontent.com';
process.env.APPLE_CLIENT_IDS = 'ar.movi.app';
process.env.SECRET_KEY = 'una-clave-de-prueba-bastante-larga-para-firmar';
const social = await import('../src/services/social.js');

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwkOf = (key: typeof pair, kid: string) => ({ ...(key.publicKey.export({ format: 'jwk' }) as object), kid, alg: 'RS256', use: 'sig' });
let fetches = 0;
let published = [jwkOf(pair, 'k1')];
const serve = async () => {
  fetches++;
  return { keys: published };
};
social.setJwksFetcherForTests(serve);

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
function sign(payload: Record<string, unknown>, opts: { kid?: string; alg?: string; key?: typeof pair } = {}) {
  const head = b64({ alg: opts.alg ?? 'RS256', kid: opts.kid ?? 'k1', typ: 'JWT' });
  const body = b64(payload);
  const signature = createSign('RSA-SHA256').update(head + '.' + body).sign((opts.key ?? pair).privateKey).toString('base64url');
  return head + '.' + body + '.' + signature;
}
const now = () => Math.floor(Date.now() / 1000);
const google = (extra: Record<string, unknown> = {}) => ({
  iss: 'https://accounts.google.com',
  aud: '123456789-abcdef.apps.googleusercontent.com',
  sub: 'google-sub-1',
  email: 'Persona@Example.com',
  email_verified: true,
  given_name: 'Pia',
  family_name: 'Lopez',
  iat: now() - 5,
  exp: now() + 300,
  ...extra,
});
const apple = (extra: Record<string, unknown> = {}) => ({
  iss: 'https://appleid.apple.com',
  aud: 'ar.movi.app',
  sub: '000123.abcdef.4567',
  email: 'x@privaterelay.appleid.com',
  email_verified: 'true',
  iat: now() - 5,
  exp: now() + 300,
  ...extra,
});
const codeOf = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
const rejects = (promise: Promise<unknown>, code: string) => assert.rejects(promise, codeOf(code), 'se esperaba ' + code);

test('un token valido de Google devuelve la identidad, el correo en minusculas y el nombre', async () => {
  const profile = await social.verifyIdToken('google', sign(google()));
  assert.deepEqual(profile, { provider: 'google', subject: 'google-sub-1', email: 'persona@example.com', firstName: 'Pia', lastName: 'Lopez' });
});

test('un token valido de Apple se acepta (email_verified como texto) y no trae nombre', async () => {
  const profile = await social.verifyIdToken('apple', sign(apple()));
  assert.equal(profile.subject, '000123.abcdef.4567');
  assert.equal(profile.email, 'x@privaterelay.appleid.com');
  assert.equal(profile.firstName, null);
});

test('el correo sin verificar no se usa', async () => {
  const profile = await social.verifyIdToken('google', sign(google({ email_verified: false })));
  assert.equal(profile.email, null);
});

test('se rechaza audiencia, emisor y proveedor equivocados', async () => {
  await rejects(social.verifyIdToken('google', sign(google({ aud: 'otra-app.apps.googleusercontent.com' }))), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google({ iss: 'https://evil.example.com' }))), 'social_token_invalid');
  await rejects(social.verifyIdToken('apple', sign(google())), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(apple())), 'social_token_invalid');
  const listed = sign(google({ aud: ['x', '123456789-abcdef.apps.googleusercontent.com'] }));
  assert.ok((await social.verifyIdToken('google', listed)).subject);
});

test('se rechaza el token vencido, el emitido en el futuro y el que no trae identidad', async () => {
  await rejects(social.verifyIdToken('google', sign(google({ exp: now() - 600 }))), 'social_token_expired');
  await rejects(social.verifyIdToken('google', sign(google({ iat: now() + 3600 }))), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google({ sub: '' }))), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google({ exp: undefined }))), 'social_token_invalid');
});

test('se rechaza la firma ajena, el algoritmo debil y el formato roto', async () => {
  await rejects(social.verifyIdToken('google', sign(google(), { key: other })), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google(), { alg: 'HS256' })), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google(), { alg: 'none' })), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', 'no.es.un jwt'), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', 'solo-dos.partes'), 'social_token_invalid');
  const ok = sign(google());
  const tampered = ok.split('.')[0] + '.' + b64(google({ sub: 'otra-persona' })) + '.' + ok.split('.')[2];
  await rejects(social.verifyIdToken('google', tampered), 'social_token_invalid');
});

test('el nonce tiene que coincidir (en claro o con SHA-256)', async () => {
  const raw = 'nonce-de-prueba-1234';
  const hashed = createHash('sha256').update(raw).digest('hex');
  assert.ok(await social.verifyIdToken('google', sign(google({ nonce: raw })), raw));
  assert.ok(await social.verifyIdToken('apple', sign(apple({ nonce: hashed })), raw));
  await rejects(social.verifyIdToken('google', sign(google({ nonce: 'otro-nonce-distinto' })), raw), 'social_token_invalid');
  await rejects(social.verifyIdToken('google', sign(google()), raw), 'social_token_invalid');
});

test('si el proveedor rota las claves se vuelve a pedir, pero no mas de una vez por minuto', async () => {
  published = [jwkOf(pair, 'k1')];
  social.setJwksFetcherForTests(serve);
  fetches = 0;
  await social.verifyIdToken('google', sign(google()));
  assert.equal(fetches, 1);
  published = [jwkOf(pair, 'k1'), jwkOf(other, 'k2')];
  // La clave nueva todavia no se conoce, pero hubo un pedido hace segundos: no se insiste.
  await rejects(social.verifyIdToken('google', sign(google(), { kid: 'k2', key: other })), 'social_token_invalid');
  assert.equal(fetches, 1);
});

test('si el proveedor no responde es un error de servicio y no de credenciales', async () => {
  social.setJwksFetcherForTests(async () => {
    throw new Error('sin red');
  });
  await rejects(social.verifyIdToken('google', sign(google())), 'social_unavailable');
  published = [jwkOf(pair, 'k1')];
  social.setJwksFetcherForTests(serve);
});

test('el vinculo firmado dura 15 minutos y no se puede alterar', () => {
  const link = { provider: 'google' as const, subject: 'sub-9', email: 'a@b.com', firstName: 'Ana', lastName: null };
  const token = social.signLinkToken(link, 1_000_000);
  assert.deepEqual(social.readLinkToken(token, 1_000_100), link);
  assert.throws(() => social.readLinkToken(token, 1_000_000 + 16 * 60), codeOf('link_token_invalid'));
  const parts = token.split('.');
  const forgedBody = Buffer.from(JSON.stringify({ ...link, subject: 'sub-10', exp: 9_999_999_999 })).toString('base64url');
  assert.throws(() => social.readLinkToken(parts[0] + '.' + forgedBody + '.' + parts[2], 1_000_100), codeOf('link_token_invalid'));
  assert.throws(() => social.readLinkToken('l1.x', 1_000_100), codeOf('link_token_invalid'));
  assert.throws(() => social.readLinkToken(token + '.extra', 1_000_100), codeOf('link_token_invalid'));
});

test('las formas de ingreso disponibles salen de la configuracion', () => {
  assert.deepEqual(social.providersEnabled(), { google: true, apple: true });
});
