// Prueba de la parte pura de la versión mínima y del estado de conexión de la app. Se corre con: cd api && npx tsx ../scripts/test-app-version.mts
import assert from 'node:assert/strict';
import { isOlder, parseVersion } from '../mobile/src/lib/app-version.ts';
import { net, setConnectionProbe, useAppStatus } from '../mobile/src/store/app-status.ts';

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };

// Versión: solo x.y.z, número por número, lo desconocido no bloquea (misma regla que api/src/lib/app-version.ts)
assert.deepEqual(parseVersion('1.2.3'), [1, 2, 3]); checks++;
for (const bad of ['', '1', '1.2', '1.2.3.4', 'v1.2.3', '1.2.3-beta', '0.0.x', null, undefined, 5]) ok(parseVersion(bad) === null, `ilegible: ${String(bad)}`);
ok(isOlder('1.0.0', '1.2.0'), '1.0.0 < 1.2.0');
ok(isOlder('1.1.99', '1.2.0'), '1.1.99 < 1.2.0');
ok(isOlder('0.9.9', '1.0.0'), '0.9.9 < 1.0.0');
ok(!isOlder('1.2.0', '1.2.0'), 'igual no es menor');
ok(!isOlder('1.10.0', '1.9.0'), '1.10.0 no es menor que 1.9.0 (no se compara como texto)');
ok(!isOlder('2.0.0', '1.99.99'), '2.0.0 no es menor');
ok(!isOlder('1.0.0', null), 'sin mínima no se exige nada');
ok(!isOlder('1.0.0', ''), 'mínima vacía no se exige nada');
ok(!isOlder('basura', '1.2.0'), 'versión propia ilegible no se bloquea');
ok(!isOlder('1.0.0', 'basura'), 'mínima ilegible no se bloquea');

// Estado de conexión
const get = () => useAppStatus.getState();
ok(!get().offline && get().update === null && get().sessionExpired === null, 'arranca sin conexión caída, sin actualización y sin sesión vencida');
let notified = 0;
const off = useAppStatus.subscribe(() => { notified++; });
net.reachable(); net.reachable();
ok(notified === 0, 'responder con conexión ya activa no despierta a la app');
net.unreachable(); net.unreachable();
ok(get().offline && notified === 1, 'sin conexión se marca una sola vez');
net.reachable();
ok(!get().offline && notified === 2, 'al responder la API vuelve la conexión');
off();

// Con la comprobación registrada, una consulta fallida no marca sin conexión por sí sola: decide la comprobación
let probes = 0;
setConnectionProbe(() => { probes++; });
net.unreachable();
ok(probes === 1 && !get().offline, 'una consulta fallida pide comprobar y no marca sin conexión sola');
get().setOffline(true);
ok(get().offline, 'la comprobación fallida marca sin conexión');
net.reachable();
ok(!get().offline, 'cualquier respuesta de la API quita el aviso');
setConnectionProbe(null);

// Actualización obligatoria: 426 sin datos primero, la configuración completa después, y un nuevo 426 no pierde lo ya sabido
net.upgradeRequired();
assert.deepEqual(get().update, { minVersion: null, storeUrl: null }); checks++;
get().requireUpdate({ minVersion: '1.2.0', storeUrl: 'https://apps.apple.com/ar/app/id1' });
assert.deepEqual(get().update, { minVersion: '1.2.0', storeUrl: 'https://apps.apple.com/ar/app/id1' }); checks++;
net.upgradeRequired();
assert.deepEqual(get().update, { minVersion: '1.2.0', storeUrl: 'https://apps.apple.com/ar/app/id1' }); checks++;
get().clearUpdate();
ok(get().update === null, 'la configuración puede quitar la exigencia');

// Sesión vencida: cada modo la marca y la app la confirma una sola vez
net.sessionExpired('rider');
ok(get().sessionExpired === 'rider', 'sesión vencida del pasajero');
get().ackSessionExpired();
ok(get().sessionExpired === null, 'se confirma una sola vez');
net.sessionExpired('driver');
ok(get().sessionExpired === 'driver', 'sesión vencida del conductor');
get().ackSessionExpired();

console.log(`app-version: ${checks} comprobaciones OK`);
