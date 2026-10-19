import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '..');
const privateFile = resolve(root, '.env.review.local');
if (process.argv[2] !== '--provision') {
  const source = parseEnv(readFileSync(resolve(root, '.env.test.local'), 'utf8'));
  assertIntegrationTarget({ ...process.env, ...source }, [], target);
  if (!existsSync(privateFile)) {
    const phone = `+549110000${String(randomInt(1000, 10000)).padStart(4, '0')}`;
    const settings = { DATABASE_URL: source.DATABASE_URL!, MOVI_ENV: 'demo', SECRET_KEY: randomBytes(32).toString('base64url'),
      DEMO_DATABASE_HOST: target.hostname, PREVIEW_DATABASE_HOST: target.hostname, TEST_DATABASE_HOST: target.hostname, TEST_BRANCH_ID: target.branchId, DEMO_PHONES: phone,
      REVIEW_DRIVER_PHONE: phone, REVIEW_DRIVER_CODE: String(randomInt(0, 1000000)).padStart(6, '0'),
      DEMO_REVIEW_RIDES: 'false', REVIEW_RIDE_PIN: '',
      REVIEW_PHONE: '', REVIEW_CODE: '', OTP_DEV_MODE: 'false', SIMULATED_DRIVERS: 'true', DRIVER_AUTO_APPROVE: 'false',
      SIM_TIME_SCALE: '4', COVERAGE_MODE: 'open', MP_ACCESS_TOKEN: '', TWILIO_ACCOUNT_SID: '', TWILIO_AUTH_TOKEN: '', TWILIO_FROM: '', TWILIO_MESSAGING_SERVICE_SID: '', PORT: '8789', PUBLIC_BASE_URL: 'http://localhost:8789' };
    for (const value of Object.values(settings)) assert.ok(!value.includes('\n') && !value.includes('\r'));
    writeFileSync(privateFile, '# PRIVADO: demo aislado, nunca subir a Git ni copiar a producción.\n' + Object.entries(settings).map(([key, value]) => `${key}=${value}`).join('\n') + '\n', { flag: 'wx' });
  }
  if (process.argv.includes('--enable-rides')) {
    const settings=parseEnv(readFileSync(privateFile,'utf8'));
    assert.equal(settings.MOVI_ENV,'demo');
    assertIntegrationTarget({...process.env,...settings,MOVI_ENV:'test',TEST_DATABASE_HOST:target.hostname,TEST_BRANCH_ID:target.branchId},[],target);
    settings.DEMO_REVIEW_RIDES='true';
    if(!/^\d{4}$/.test(settings.REVIEW_RIDE_PIN??''))settings.REVIEW_RIDE_PIN=String(randomInt(0,10000)).padStart(4,'0');
    for(const value of Object.values(settings))assert.ok(typeof value==='string'&&!value.includes('\n')&&!value.includes('\r'));
    writeFileSync(privateFile,'# PRIVADO: demo local aislado; nunca subir ni copiar a producción.\n'+Object.entries(settings).map(([key,value])=>`${key}=${value}`).join('\n')+'\n');
  }
  // El proceso hijo carga solo el archivo nuevo; nunca imprime sus valores.
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--env-file', privateFile, resolve(root, 'scripts/prepare-review.ts'), '--provision'], { cwd: root, env: { ...process.env, VERCEL: '', VERCEL_ENV: '' }, stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

assert.equal(process.env.MOVI_ENV, 'demo');
assertIntegrationTarget({ ...process.env, MOVI_ENV: 'test', TEST_DATABASE_HOST: target.hostname, TEST_BRANCH_ID: target.branchId }, [], target);
const { app } = await import('../src/api.js');
const { env } = await import('../src/env.js');
const { db } = await import('../src/db.js');
const phone = env.reviewDriverPhone;
assert.ok(phone && env.reviewDriverCode);
const existing = await db()`select is_review from users where phone = ${phone} union all select is_review from driver_accounts where phone = ${phone}`;
assert.ok(existing.every((row) => row.is_review), 'No se convierte una cuenta normal en revisión');
async function call(path: string, token = '', body?: unknown, method = 'POST') {
  const response = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  return { status: response.status, body: await response.json() as any };
}
const started = await call('/v1/auth/otp/start', '', { phone });
assert.equal(started.status, 200, 'Si se ejecutó hace menos de 30 s, esperar el cooldown antes de repetir.');
assert.equal(started.body.channel, 'review');
assert.equal(started.body.devCode, undefined);
const passenger = await call('/v1/auth/otp/verify', '', { phone, code: env.reviewDriverCode });
assert.equal(passenger.status, 200);
let driver: { status: number; body: any } | undefined;
try {
  driver = await call('/v1/driver/auth/from-passenger', passenger.body.token);
  assert.equal(driver.status, 200);
  if (!driver.body.driver) {
    const profile = await call('/v1/driver/profile', driver.body.token, { firstName: 'Revisión', lastName: 'MOVI', rideType: 'auto',
      vehicle: { make: 'Toyota', model: 'Etios', color: 'Blanco', colorHex: '#FFFFFF', plate: 'ZZ 999 ZZ' }, lat: -27.4862, lng: -55.1196 }, 'PUT');
    assert.equal(profile.status, 200);
    assert.equal(profile.body.account.status, 'approved');
  }
  const [marked] = await db()`select a.is_review, a.status, d.is_simulated from driver_accounts a join drivers d on d.id = a.driver_id where a.phone = ${phone}`;
  assert.equal(marked!.is_review, true);
  assert.equal(marked!.status, 'approved');
  assert.equal(marked!.is_simulated, false);
  assert.equal((await call('/v1/driver/state', driver.body.token, undefined, 'GET')).status, 200);
  console.log('OK: acceso privado a ambos modos, conductor aprobado en demo y sin SMS.');

  const originalMode = env.mode;
  const originalPhone = env.reviewDriverPhone;
  try {
    // Se usa SIEMPRE movi_test. Solo cambia la política de este proceso de prueba.
    env.mode = 'production';
    env.reviewDriverPhone = '';
    assert.equal((await call('/v1/driver/me', driver.body.token, undefined, 'GET')).status, 401);
    assert.equal((await call('/v1/me', passenger.body.token, undefined, 'GET')).status, 401);
    assert.equal((await call('/v1/auth/from-driver', driver.body.token)).status, 401);
    console.log('OK: marcas de revisión bloquean los tokens fuera de demo aun retirando la variable privada.');
  } finally { env.mode = originalMode; env.reviewDriverPhone = originalPhone; }
} finally {
  if (driver?.body.token) await call('/v1/driver/auth/logout', driver.body.token);
  await call('/v1/auth/logout', passenger.body.token);
}
console.log('Cuenta preparada SOLO en movi_test. Credenciales: api/.env.review.local (ignorado). Sesiones del ensayo cerradas.');
