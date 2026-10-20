import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareVersions, isOlder, parseVersion } from '../src/lib/app-version.js';
import { readEnvironment } from '../src/config/environment.js';

test('parseVersion solo acepta x.y.z y trata el resto como desconocido', () => {
  assert.deepEqual(parseVersion('1.2.3'), [1, 2, 3]);
  assert.deepEqual(parseVersion(' 10.0.25 '), [10, 0, 25]);
  for (const bad of ['', '1', '1.2', '1.2.3.4', '1.2.x', 'v1.2.3', '1.2.3-beta', '-1.2.3', '1.2.99999', '１.2.3', null, undefined, 123, {}]) {
    assert.equal(parseVersion(bad), null, String(bad));
  }
});

test('compareVersions compara número por número, no como texto', () => {
  assert.equal(compareVersions([1, 10, 0], [1, 9, 0]), 1);
  assert.equal(compareVersions([1, 9, 0], [1, 10, 0]), -1);
  assert.equal(compareVersions([2, 0, 0], [1, 99, 99]), 1);
  assert.equal(compareVersions([1, 2, 3], [1, 2, 3]), 0);
  assert.equal(compareVersions([1, 2, 3], [1, 2, 4]), -1);
});

test('isOlder solo es verdadero con dos versiones válidas y la primera menor', () => {
  assert.equal(isOlder('1.0.0', '1.2.0'), true);
  assert.equal(isOlder('1.1.99', '1.2.0'), true);
  assert.equal(isOlder('1.2.0', '1.2.0'), false);
  assert.equal(isOlder('1.10.0', '1.9.0'), false);
  assert.equal(isOlder('basura', '1.2.0'), false);
  assert.equal(isOlder('1.0.0', ''), false);
  assert.equal(isOlder(undefined, '1.2.0'), false);
});

test('la configuración acepta la versión mínima y el enlace, y rechaza lo mal formado', () => {
  const ok = readEnvironment({ MOVI_ENV: 'test', APP_MIN_VERSION: '1.2.0', APP_LATEST_VERSION: '1.3.0', APP_STORE_URL: 'https://apps.apple.com/ar/app/id1' });
  assert.equal(ok.appMinVersion, '1.2.0');
  assert.equal(ok.appLatestVersion, '1.3.0');
  assert.equal(ok.appStoreUrl, 'https://apps.apple.com/ar/app/id1');
  const empty = readEnvironment({ MOVI_ENV: 'test' });
  assert.deepEqual([empty.appMinVersion, empty.appLatestVersion, empty.appStoreUrl], ['', '', '']);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', APP_MIN_VERSION: '1.2' }), /APP_MIN_VERSION/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', APP_LATEST_VERSION: 'última' }), /APP_LATEST_VERSION/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', APP_STORE_URL: 'http://apps.apple.com/x' }), /APP_STORE_URL/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', APP_STORE_URL: 'javascript:alert(1)' }), /APP_STORE_URL/);
  assert.throws(() => readEnvironment({ MOVI_ENV: 'test', APP_STORE_URL: 'https://a b' }), /APP_STORE_URL/);
});
