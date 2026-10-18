import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readEnvironment, validateEnvironment } from '../src/config/environment.js';
const demo = { MOVI_ENV: 'demo', DEMO_PHONES: '+5491100000090', DEMO_DATABASE_HOST: 'isolated.example', DATABASE_URL: 'postgres://test:test@isolated.example/movi_test', SECRET_KEY: 'test-only-key', REVIEW_DRIVER_PHONE: '+5491100000090', REVIEW_DRIVER_CODE: '000000' };
test('revisión conductor: solo demo aislado y allowlist explícita', () => {
  assert.doesNotThrow(() => validateEnvironment(readEnvironment(demo)));
  for (const override of [{ MOVI_ENV: 'production' }, { MOVI_ENV: 'development' }, { DEMO_DATABASE_HOST: '' }, { DEMO_DATABASE_HOST: 'wrong.example' }, { REVIEW_DRIVER_CODE: '' }, { REVIEW_DRIVER_PHONE: '+5491100000091' }, { MP_ACCESS_TOKEN: 'test-not-real' }]) assert.throws(() => validateEnvironment(readEnvironment({ ...demo, ...override })));
});
