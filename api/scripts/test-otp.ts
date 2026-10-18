import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };

assertIntegrationTarget(process.env, [], target);
process.env.OTP_DEV_MODE = 'true';
process.env.TWILIO_ACCOUNT_SID = '';
process.env.TWILIO_AUTH_TOKEN = '';
process.env.TWILIO_FROM = '';
const { startOtp, consumeOtp } = await import('../src/services/otp.js');
const { db } = await import('../src/db.js');
const { app } = await import('../src/api.js');
const phones = Array.from({ length: 6 }, (_, index) => `+549110009${String((randomInt(0, 1600) * 6 + index) % 10000).padStart(4, '0')}`);
assert.equal(new Set(phones).size, phones.length);
const existing = await db()`select phone from otp_codes where phone = any(${phones}::text[])
  union select phone from users where phone = any(${phones}::text[])
  union select phone from driver_accounts where phone = any(${phones}::text[])`;
assert.equal(existing.length, 0, 'fixture debe empezar sin identidades existentes');
let passed = 0;
const check = (label: string) => { passed++; console.log(`OK ${passed}: ${label}`); };
const rejectCode = (code: string) => (error: unknown) => Boolean(error && typeof error === 'object' && 'code' in error && error.code === code);
try {
  const starts = await Promise.allSettled(Array.from({ length: 8 }, () => startOtp(phones[0]!)));
  assert.equal(starts.filter((r) => r.status === 'fulfilled').length, 1);
  assert.ok(starts.filter((r) => r.status === 'rejected').every((r) => r.status === 'rejected' && rejectCode('resend_too_soon')(r.reason)));
  check('ocho inicios simultáneos reservan un único código');

  const initial = starts.find((r) => r.status === 'fulfilled');
  assert.ok(initial?.status === 'fulfilled' && initial.value.devCode);
  const consumed = await Promise.allSettled(Array.from({ length: 8 }, () => consumeOtp(phones[0]!, initial.value.devCode!)));
  assert.equal(consumed.filter((r) => r.status === 'fulfilled').length, 1);
  check('ocho verificaciones del mismo código: una sola gana');

  const locked = await startOtp(phones[1]!);
  const wrong = locked.devCode === '000000' ? '111111' : '000000';
  const attempts = await Promise.allSettled(Array.from({ length: 12 }, () => consumeOtp(phones[1]!, wrong)));
  assert.equal(attempts.filter((r) => r.status === 'rejected' && rejectCode('otp_invalid')(r.reason)).length, 5);
  const [counter] = await db()`select attempts from otp_codes where phone = ${phones[1]}`;
  assert.equal(counter!.attempts, 5);
  await assert.rejects(consumeOtp(phones[1]!, locked.devCode!), rejectCode('otp_locked'));
  check('intentos concurrentes limitados a cinco; el correcto no salta el bloqueo');

  const old = await startOtp(phones[2]!);
  await db()`update otp_codes set created_at = now() - interval '31 seconds' where phone = ${phones[2]}`;
  const latest = await startOtp(phones[2]!);
  await consumeOtp(phones[2]!, latest.devCode!);
  await assert.rejects(consumeOtp(phones[2]!, old.devCode!), rejectCode('otp_expired'));
  check('reenviar y consumir el nuevo no reactiva el anterior');

  const expiry = await startOtp(phones[3]!);
  await db()`update otp_codes set expires_at = now() - interval '1 second' where phone = ${phones[3]}`;
  await assert.rejects(consumeOtp(phones[3]!, expiry.devCode!), rejectCode('otp_expired'));
  check('vencimiento comprobado contra la base');

  const shared = await startOtp(phones[4]!);
  const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => app.request(i % 2 ? '/v1/auth/otp/verify' : '/v1/driver/auth/otp/verify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: phones[4], code: shared.devCode }),
  })));
  assert.equal(responses.filter((r) => r.status === 200).length, 1);
  assert.ok(responses.every((r) => r.status === 200 || r.status === 400));
  check('las dos rutas compiten por una sola verificación, sin duplicar sesiones');

  const { env } = await import('../src/env.js');
  const previousSms = { ...env.twilio };
  const previousFetch = globalThis.fetch;
  let sent = 0;
  try {
    Object.assign(env.twilio, { accountSid: `AC${'a'.repeat(32)}`, authToken: 'synthetic-only', from: '+15550000000' });
    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith('https://api.twilio.com/')) { sent++; return new Response('', { status: 503 }); }
      return previousFetch(input, init);
    };
    await assert.rejects(startOtp(phones[5]!), rejectCode('sms_provider_error'));
    const [failed] = await db()`select consumed_at from otp_codes where phone = ${phones[5]}`;
    assert.ok(failed?.consumed_at);
    assert.equal(sent, 1);
    check('fallo SMS invalida la reserva y no reintenta ni envía mensajes reales');
  } finally { globalThis.fetch = previousFetch; Object.assign(env.twilio, previousSms); }
} finally {
  await db().transaction((sql) => [
    sql`delete from driver_accounts where phone = any(${phones}::text[])`,
    sql`delete from users where phone = any(${phones}::text[])`,
    sql`delete from otp_codes where phone = any(${phones}::text[])`,
  ]);
  console.log('Fixtures OTP eliminadas de movi_test.');
}
console.log(`OTP: ${passed} escenarios OK.`);
