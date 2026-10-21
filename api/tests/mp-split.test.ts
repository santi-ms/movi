import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readEnvironment } from '../src/config/environment.js';
import { openToken, sealToken } from '../src/lib/seal.js';

test('MP_APP_ID y MP_CLIENT_SECRET se configuran juntos y con un ID numérico', () => {
  const ok = readEnvironment({ MOVI_ENV: 'test', MP_APP_ID: '1234567890', MP_CLIENT_SECRET: 'secreto' });
  assert.equal(ok.mpAppId, '1234567890');
  assert.equal(readEnvironment({ MOVI_ENV: 'test' }).mpAppId, '');
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', MP_APP_ID: '1234567890' }), /juntos/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', MP_CLIENT_SECRET: 'secreto' }), /juntos/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', MP_APP_ID: 'abc', MP_CLIENT_SECRET: 'secreto' }), /numérico/);
});

test('en producción el reparto exige token, secreto del webhook y una URL pública https', () => {
  const base = { MOVI_ENV: 'production', MP_APP_ID: '1234567890', MP_CLIENT_SECRET: 'secreto' };
  assert.throws(() => readEnvironment(base), /MP_ACCESS_TOKEN/);
  assert.throws(() => readEnvironment({ ...base, MP_ACCESS_TOKEN: 'APP_USR-x', MP_WEBHOOK_SECRET: 'x', PUBLIC_BASE_URL: 'http://api.example.com' }), /https/);
  assert.equal(readEnvironment({ ...base, MP_ACCESS_TOKEN: 'APP_USR-x', MP_WEBHOOK_SECRET: 'x', PUBLIC_BASE_URL: 'https://api.example.com' }).mpAppId, '1234567890');
});

test('los tokens se cifran con AES-GCM: ida y vuelta, distinto cada vez y se detecta si se altera', () => {
  const sealed = sealToken('APP_USR-1234-secreto');
  assert.equal(openToken(sealed), 'APP_USR-1234-secreto');
  assert.notEqual(sealToken('APP_USR-1234-secreto'), sealed);
  assert.ok(!sealed.includes('APP_USR'));
  const bytes = Buffer.from(sealed, 'base64');
  bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1;
  assert.throws(() => openToken(bytes.toString('base64')));
});
