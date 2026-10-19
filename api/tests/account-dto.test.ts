import assert from 'node:assert/strict';
import test from 'node:test';

import { toAccountDto } from '../src/services/drivers.js';

const account = { id: 'a1', phone: '+5491100000001', status: 'approved' as const, createdAt: '2026-10-18T00:00:00.000Z', driverId: 'd1' };

test('la cuenta de conductor no expone la marca de demostración fuera del entorno demo', () => {
  // Las pruebas unitarias no corren en MOVI_ENV=demo: ni siquiera la cuenta de revisión lleva `demo`.
  assert.equal('demo' in toAccountDto({ ...account, isReview: true }), false);
  assert.equal('demo' in toAccountDto({ ...account, isReview: false }), false);
  assert.deepEqual(Object.keys(toAccountDto({ ...account, isReview: false })).sort(), ['createdAt', 'id', 'phone', 'status']);
});
