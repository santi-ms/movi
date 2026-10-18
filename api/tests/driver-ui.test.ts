import assert from 'node:assert/strict';
import { test } from 'node:test';
import { argentinaPhone, argentinaDay, profileError } from '../../mobile/src/driver/lib/forms.js';
import { historyCursor, parseHistoryCursor } from '../src/lib/history-cursor.js';

test('conductor: teléfono argentino y código de área sin prefijos ambiguos', () => {
  assert.equal(argentinaPhone('3764 123456'), '+5493764123456');
  assert.equal(argentinaPhone('+54 9 3764 123456'), '+5493764123456');
  assert.equal(argentinaPhone('03764 15456789'), null);
  assert.equal(argentinaPhone('1234'), null);
});
test('conductor: fechas operativas cruzan medianoche/mes en Argentina', () => {
  assert.equal(argentinaDay(0, new Date('2026-11-01T02:59:00Z')), '2026-10-31');
  assert.equal(argentinaDay(1, new Date('2026-11-01T02:59:00Z')), '2026-11-01');
  assert.equal(argentinaDay(-1, new Date('2026-01-01T15:00:00Z')), '2025-12-31');
});
test('conductor: formulario rechaza datos vacíos y admite patentes vigentes', () => {
  const form = { firstName: 'Ana', lastName: 'Prueba', rideType: 'auto' as const, vehicle: { make: 'Marca', model: 'Modelo', color: 'Blanco', colorHex: '#FFFFFF', plate: 'AB 123 CD' } };
  assert.equal(profileError(form), null);
  for (const plate of ['ABC 123', 'A123BCD', '123ABC']) assert.equal(profileError({ ...form, vehicle: { ...form.vehicle, plate } }), null);
  assert.ok(profileError({ ...form, firstName: '  ' }));
  assert.ok(profileError({ ...form, vehicle: { ...form.vehicle, plate: 'INVALIDA' } }));
});
test('historial: cursor preserva microsegundos y rechaza datos malformados', () => {
  const at = '2026-10-18 12:30:40.123456+00';
  const id = '00112233-4455-6677-8899-aabbccddeeff';
  assert.deepEqual(parseHistoryCursor(historyCursor(at, id)), { at, id });
  assert.deepEqual(parseHistoryCursor(), { at: null, id: null });
  for (const cursor of ['invalid!', 'e30', historyCursor('not-a-date', id), historyCursor(at, 'invalid'), historyCursor('2026-10-18', id), historyCursor('2026-02-31T12:00:00Z', id)]) assert.throws(() => parseHistoryCursor(cursor));
});
