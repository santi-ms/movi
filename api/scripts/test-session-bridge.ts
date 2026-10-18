import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env, [], target);
process.env.OTP_DEV_MODE = 'true';
process.env.TWILIO_ACCOUNT_SID = '';
process.env.TWILIO_AUTH_TOKEN = '';
process.env.TWILIO_FROM = '';
const { app } = await import('../src/api.js');
const { db } = await import('../src/db.js');
const { sha256 } = await import('../src/lib/crypto.js');
const phone = `+549110007${String(randomInt(0, 10000)).padStart(4, '0')}`;
assert.equal((await db()`select id from users where phone = ${phone} union select id from driver_accounts where phone = ${phone} union select id from otp_codes where phone = ${phone}`).length, 0);
let passed = 0;
const check = (label: string) => console.log(`OK ${++passed}: ${label}`);
async function call(path: string, token = '', body?: unknown, method = 'POST') {
  const response = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  return { status: response.status, body: await response.json() as any };
}
try {
  const otp = await call('/v1/auth/otp/start', '', { phone });
  assert.equal(otp.status, 200);
  const passenger = await call('/v1/auth/otp/verify', '', { phone, code: otp.body.devCode });
  assert.equal(passenger.status, 200);
  const driver = await call('/v1/driver/auth/from-passenger', passenger.body.token);
  assert.equal(driver.status, 200);
  assert.equal(driver.body.account.phone, passenger.body.user.phone);
  assert.equal(driver.body.account.status, 'pending');
  assert.equal(driver.body.driver, null);
  assert.notEqual(driver.body.token, passenger.body.token);
  assert.equal((await db()`select id from otp_codes where phone = ${phone}`).length, 1);
  check('un OTP crea dos sesiones separadas; conductor sigue pendiente, sin segundo SMS');

  assert.equal((await call('/v1/driver/me', passenger.body.token, undefined, 'GET')).status, 401);
  assert.equal((await call('/v1/me', driver.body.token, undefined, 'GET')).status, 401);
  assert.equal((await call('/v1/driver/auth/from-passenger', driver.body.token)).status, 401);
  assert.equal((await call('/v1/auth/from-driver', passenger.body.token)).status, 401);
  assert.equal((await call('/v1/driver/auth/from-passenger', passenger.body.token, { phone: '+5491100000000' })).status, 400);
  check('cada token conserva su rol y el cliente no elige otro teléfono');

  const reverse = await call('/v1/auth/from-driver', driver.body.token);
  assert.equal(reverse.status, 200);
  assert.equal(reverse.body.user.id, passenger.body.user.id);
  const [origin] = await db()`select phone_verified_at::text as at from sessions where token_hash = ${sha256(passenger.body.token)}`;
  const [copied] = await db()`select phone_verified_at::text as at from sessions where token_hash = ${sha256(reverse.body.token)}`;
  assert.equal(copied!.at, origin!.at);
  check('el intercambio inverso conserva la fecha original, sin renovar la verificación');

  const concurrent = await Promise.all(Array.from({ length: 6 }, () => call('/v1/driver/auth/from-passenger', passenger.body.token)));
  assert.ok(concurrent.every((result) => result.status === 200 && result.body.account.id === driver.body.account.id));
  assert.equal((await db()`select id from driver_accounts where phone = ${phone}`).length, 1);
  assert.equal((await db()`select id from otp_codes where phone = ${phone}`).length, 1);
  check('intercambios concurrentes no duplican la cuenta ni generan OTP');

  await db()`update sessions set phone_verified_at = now() - interval '11 minutes' where user_id = ${passenger.body.user.id}`;
  await db()`update driver_sessions set phone_verified_at = now() - interval '11 minutes' where account_id = ${driver.body.account.id}`;
  assert.equal((await call('/v1/driver/auth/from-passenger', passenger.body.token)).body.error.code, 'phone_verification_required');
  assert.equal((await call('/v1/auth/from-driver', driver.body.token)).body.error.code, 'phone_verification_required');
  check('la ventana de diez minutos vence en ambos sentidos');

  await call('/v1/auth/logout', passenger.body.token);
  assert.equal((await call('/v1/driver/auth/from-passenger', passenger.body.token)).status, 401);
  assert.equal((await call('/v1/driver/me', driver.body.token, undefined, 'GET')).status, 200);
  check('revocar el origen impide intercambiar; las sesiones siguen independientes');
} finally {
  await db().transaction((sql) => [sql`delete from driver_accounts where phone = ${phone}`, sql`delete from users where phone = ${phone}`, sql`delete from otp_codes where phone = ${phone}`]);
  console.log('Fixture de intercambio eliminada de movi_test.');
}
console.log(`Sesiones entre modos: ${passed} escenarios OK.`);
