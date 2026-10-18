import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendTwilioSms, smsConfigured } from '../src/services/sms-adapter.js';
const config = { accountSid: `AC${'a'.repeat(32)}`, authToken: 'test-only', from: '+15550000000' };
const accepted = { sid: `SM${'b'.repeat(32)}`, status: 'queued' };
const fails = (code: string) => (error: unknown) => error instanceof Error && 'code' in error && error.code === code && !error.message.includes(config.authToken);
test('SMS: configuración completa y selección de Messaging Service', async () => {
  assert.equal(smsConfigured({ ...config, authToken: '' }), false);
  let sent = 0;
  const fetcher: typeof fetch = async (url, init) => {
    sent++;
    assert.equal(String(url), `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`);
    assert.ok(init?.signal);
    const form = new URLSearchParams(String(init?.body));
    assert.equal(form.get('To'), '+5491100000099');
    assert.equal(form.get('MessagingServiceSid'), 'MG-test');
    assert.equal(form.has('From'), false);
    return Response.json(accepted, { status: 201 });
  };
  assert.deepEqual(await sendTwilioSms({ ...config, messagingServiceSid: 'MG-test' }, '+5491100000099', '000000', 'MOVI', fetcher), { provider: 'twilio', accepted: true });
  assert.equal(sent, 1);
});
test('SMS: fallos HTTP y respuesta rechazada no se presentan como entregados', async () => {
  for (const status of [400, 401, 429, 500, 503]) await assert.rejects(sendTwilioSms(config, '+5491100000099', '000000', 'MOVI', async () => new Response('private provider detail', { status })), fails('sms_provider_error'));
  for (const result of [{}, { ...accepted, status: 'failed' }, { ...accepted, status: 'undelivered' }]) await assert.rejects(sendTwilioSms(config, '+5491100000099', '000000', 'MOVI', async () => Response.json(result)), fails('sms_provider_error'));
});
test('SMS: timeout/red se traducen sin filtrar respuesta, código o credenciales', async () => {
  await assert.rejects(sendTwilioSms(config, '+5491100000099', '000000', 'MOVI', async () => { throw Object.assign(new Error('private'), { name: 'TimeoutError' }); }), fails('sms_timeout'));
  await assert.rejects(sendTwilioSms(config, '+5491100000099', '000000', 'MOVI', async () => { throw new Error('private'); }), fails('sms_unavailable'));
});
