import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync, randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env, [], target);

// Ingreso con Google y Apple de punta a punta contra la base de pruebas, con tokens firmados por una clave de pruebas.
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.OTP_DEV_MODE = 'true';
process.env.TWILIO_ACCOUNT_SID = '';
process.env.TWILIO_AUTH_TOKEN = '';
process.env.TWILIO_FROM = '';
process.env.GOOGLE_CLIENT_IDS = '123456789-abcdef.apps.googleusercontent.com';
process.env.APPLE_CLIENT_IDS = 'ar.movi.app';
process.env.SOCIAL_TEST_KEY_B64 = Buffer.from(pair.publicKey.export({ type: 'spki', format: 'pem' }) as string).toString('base64');
const { app } = await import('../src/api.js');
const { db } = await import('../src/db.js');
const { signLinkToken } = await import('../src/services/social.js');

const suffix = () => String(randomInt(0, 10000)).padStart(4, '0');
const phoneA = '+549110008' + suffix();
const phoneB = '+549110008' + suffix();
const phones = [phoneA, phoneB];
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function token(provider: 'google' | 'apple', sub: string, extra: Record<string, unknown> = {}) {
  const head = b64({ alg: 'RS256', kid: 'movi-test', typ: 'JWT' });
  const base = provider === 'google'
    ? { iss: 'https://accounts.google.com', aud: '123456789-abcdef.apps.googleusercontent.com', email: 'pia.' + sub + '@example.com', email_verified: true, given_name: 'Pia', family_name: 'Lopez' }
    : { iss: 'https://appleid.apple.com', aud: 'ar.movi.app', email: sub + '@privaterelay.appleid.com', email_verified: 'true' };
  const body = b64({ ...base, sub, iat: now() - 5, exp: now() + 300, ...extra });
  return head + '.' + body + '.' + createSign('RSA-SHA256').update(head + '.' + body).sign(pair.privateKey).toString('base64url');
}

let passed = 0;
const check = (label: string) => console.log('OK ' + ++passed + ': ' + label);
async function call(path: string, bearer = '', body?: unknown, method = 'POST') {
  const response = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) },
    body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body ?? {}),
  });
  return { status: response.status, body: (await response.json()) as any };
}
async function otp(path: string, phone: string, extra: Record<string, unknown> = {}) {
  await db()`delete from otp_codes where phone = ${phone}`; // sin espera entre pedidos: la prueba no mide el limite de codigos
  const start = await call(path + '/otp/start', '', { phone });
  assert.equal(start.status, 200);
  return call(path + '/otp/verify', '', { phone, code: start.body.devCode, ...extra });
}
const identities = async (phone: string) => (await db()`select provider, subject from auth_identities where phone = ${phone} order by provider`) as { provider: string; subject: string }[];
const gSub = 'g-' + suffix() + suffix();
const aSub = 'a-' + suffix() + suffix();

try {
  for (const phone of phones) assert.equal((await db()`select phone from users where phone = ${phone} union select phone from driver_accounts where phone = ${phone}`).length, 0);

  const providers = await call('/v1/auth/providers', '', undefined, 'GET');
  assert.deepEqual(providers.body, { google: true, apple: true });
  check('la API informa que Google y Apple estan disponibles');

  // 1) Identidad nueva: falta verificar el celular y todavia no se guarda nada
  const first = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'phone_required');
  assert.equal(first.body.profile.firstName, 'Pia');
  assert.equal(first.body.token, undefined);
  assert.equal((await db()`select 1 from auth_identities where subject = ${gSub}`).length, 0);
  check('una identidad nueva de Google no entra sola: pide verificar el celular y no guarda nada todavia');

  // 2) El celular se verifica con SMS y la identidad queda vinculada; la sesion si puede abrir el otro modo
  const linked = await otp('/v1/auth', phoneA, { linkToken: first.body.linkToken });
  assert.equal(linked.status, 200);
  assert.equal(linked.body.user.firstName, 'Pia');
  assert.equal(linked.body.user.email, 'pia.' + gSub + '@example.com');
  assert.deepEqual(await identities(phoneA), [{ provider: 'google', subject: gSub }]);
  const bridge = await call('/v1/driver/auth/from-passenger', linked.body.token);
  assert.equal(bridge.status, 200);
  check('con el codigo por SMS se crea la cuenta con el nombre y el correo de Google y queda vinculada');

  // 3) La proxima vez entra directo, sin SMS, pero esa sesion no abre el modo conductor
  const again = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(again.status, 200);
  assert.equal(again.body.status, 'signed_in');
  assert.equal(again.body.user.id, linked.body.user.id);
  assert.equal((await call('/v1/me', again.body.token, undefined, 'GET')).status, 200);
  const noBridge = await call('/v1/driver/auth/from-passenger', again.body.token);
  assert.equal(noBridge.status, 409);
  assert.equal(noBridge.body.error.code, 'phone_verification_required');
  assert.equal((await db()`select id from otp_codes where phone = ${phoneA}`).length, 1);
  check('la segunda vez entra directo sin SMS; esa sesion no abre el otro modo sin verificar el celular');

  // 4) El modo conductor reconoce la misma identidad
  const asDriver = await call('/v1/driver/auth/social', '', { provider: 'google', idToken: token('google', gSub) });
  assert.equal(asDriver.status, 200);
  assert.equal(asDriver.body.status, 'signed_in');
  assert.equal(asDriver.body.account.phone, phoneA);
  assert.equal((await call('/v1/auth/from-driver', asDriver.body.token)).status, 409);
  check('la misma identidad entra al modo conductor del mismo celular');

  // 5) Una identidad ya vinculada no se puede llevar a otro celular, y el codigo no se gasta
  const staleLink = signLinkToken({ provider: 'google', subject: gSub, email: null, firstName: null, lastName: null });
  const startB = await call('/v1/auth/otp/start', '', { phone: phoneB });
  const refused = await call('/v1/auth/otp/verify', '', { phone: phoneB, code: startB.body.devCode, linkToken: staleLink });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error.code, 'identity_in_use');
  assert.equal((await call('/v1/auth/otp/verify', '', { phone: phoneB, code: startB.body.devCode })).status, 200);
  assert.deepEqual(await identities(phoneB), []);
  check('una identidad de otro celular no se puede vincular y el codigo sigue sirviendo');

  // 6) Un celular tiene una sola cuenta de Google
  const second = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', 'g2-' + suffix()) });
  assert.equal(second.body.status, 'phone_required');
  const conflicting = await otp('/v1/auth', phoneA, { linkToken: second.body.linkToken });
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.body.error.code, 'identity_conflict');
  assert.equal((await identities(phoneA)).length, 1);
  check('un celular no acepta una segunda cuenta de Google');

  // 7) Apple en el mismo celular: otro proveedor; el nombre de la app solo completa lo vacio
  const apple = await call('/v1/auth/social', '', { provider: 'apple', idToken: token('apple', aSub), firstName: 'Ana', lastName: 'Gomez' });
  assert.equal(apple.body.status, 'phone_required');
  assert.equal(apple.body.profile.firstName, 'Ana');
  const appleLinked = await otp('/v1/auth', phoneA, { linkToken: apple.body.linkToken });
  assert.equal(appleLinked.status, 200);
  assert.equal(appleLinked.body.user.firstName, 'Pia');
  assert.deepEqual((await identities(phoneA)).map((i) => i.provider), ['apple', 'google']);
  const appleAgain = await call('/v1/auth/social', '', { provider: 'apple', idToken: token('apple', aSub) });
  assert.equal(appleAgain.body.status, 'signed_in');
  assert.equal(appleAgain.body.user.id, linked.body.user.id);
  check('Apple se vincula al mismo celular sin pisar el nombre ya cargado y despues entra directo');

  // 8) Vinculos y tokens que no valen
  const tampered = await otp('/v1/auth', phoneB, { linkToken: apple.body.linkToken + 'x' });
  assert.equal(tampered.body.error.code, 'link_token_invalid');
  const old = signLinkToken({ provider: 'apple', subject: 'a-viejo', email: null, firstName: null, lastName: null }, now() - 3600);
  assert.equal((await otp('/v1/auth', phoneB, { linkToken: old })).body.error.code, 'link_token_invalid');
  const wrongAud = await call('/v1/auth/social', '', { provider: 'google', idToken: token('google', 'x-' + suffix(), { aud: 'otra.apps.googleusercontent.com' }) });
  assert.equal(wrongAud.status, 401);
  const expiredToken = await call('/v1/auth/social', '', { provider: 'apple', idToken: token('apple', 'y-' + suffix(), { exp: now() - 3600 }) });
  assert.equal(expiredToken.body.error.code, 'social_token_expired');
  const forgedHead = b64({ alg: 'RS256', kid: 'movi-test' });
  const forgedBody = b64({ iss: 'https://appleid.apple.com', aud: 'ar.movi.app', sub: aSub, exp: now() + 300 });
  const forged = forgedHead + '.' + forgedBody + '.' + Buffer.from('firma-falsa').toString('base64url');
  assert.equal((await call('/v1/auth/social', '', { provider: 'apple', idToken: forged })).status, 401);
  assert.equal((await call('/v1/auth/social', '', { provider: 'twitter', idToken: 'x'.repeat(30) })).status, 400);
  check('el vinculo adulterado o vencido y los tokens con audiencia, vencimiento o firma incorrectos se rechazan');

  // 9) Borrado: la identidad se va con la ultima cuenta del celular
  assert.equal((await call('/v1/me', again.body.token, undefined, 'DELETE')).status, 200);
  assert.equal((await identities(phoneA)).length, 2);
  assert.equal((await call('/v1/driver/me', asDriver.body.token, undefined, 'DELETE')).status, 200);
  assert.equal((await identities(phoneA)).length, 0);
  check('al eliminar la ultima cuenta del celular tambien se borran las identidades de Google y Apple');
} finally {
  for (const phone of phones) {
    await db()`delete from auth_identities where phone = ${phone}`;
    await db()`delete from users where phone = ${phone}`;
    await db()`delete from driver_accounts where phone = ${phone}`;
    await db()`delete from otp_codes where phone = ${phone}`;
  }
}
console.log('social: ' + passed + ' comprobaciones OK');
