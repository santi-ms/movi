/** Datos exclusivamente sintéticos para revisar Conductor en navegador, nunca producción. */
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env, [], target);
const mode = process.argv[2];
if (!['ride', 'pin', 'pending', 'suspended', 'approved', 'cleanup'].includes(mode ?? '')) throw new Error('Elegí ride, pin, pending, suspended, approved o cleanup.');
process.env.SIMULATED_DRIVERS = 'false';
process.env.OTP_DEV_MODE = 'true';
const { app } = await import('../src/api.js');
const { db } = await import('../src/db.js');
const { sha256, newSessionToken } = await import('../src/lib/crypto.js');
const sql = db();
if (mode === 'cleanup') {
  // No OTP/login ni dependencia de la cuenta 0088: también recupera guiones abortados por 429.
  const phones = ['+5491100000088', '+5491100000089', '+5491100000066', '+5491100000067',
    ...Array.from({length:10},(_,i)=>`+549110000005${i}`),
    ...Array.from({length:10},(_,i)=>`+549110000007${i}`)];
  const result = await sql.transaction((q) => [
    q`delete from rides where rider_id in (select id from users where phone = any(${phones}::text[]))
      or driver_id in (select driver_id from driver_accounts where phone = any(${phones}::text[]))`,
    q`delete from drivers where id in (select driver_id from driver_accounts where phone = any(${phones}::text[])) and not is_simulated`,
    q`delete from driver_accounts where phone = any(${phones}::text[]) returning id`,
    q`delete from users where phone = any(${phones}::text[]) returning id`,
  ]);
  console.log(`Fixture limpia: ${result[2]?.length ?? 0} cuentas de conductor, ${result[3]?.length ?? 0} pasajeros; sesiones eliminadas por cascada.`);
  process.exit(0);
}
const [account] = await sql`select a.id, a.driver_id from driver_accounts a join drivers d on d.id = a.driver_id
  where a.phone = '+5491100000088' and d.first_name = 'Prueba' and d.last_name = 'Interfaz'`;
if (!account) throw new Error('Primero registrá Prueba Interfaz con el teléfono sintético 11 0000 0088 en movi_test.');
if (mode === 'pin') {
  const [ride] = await sql`select pin_code as pin from rides where driver_id = ${account.driver_id} and status = 'arrived' limit 1`;
  console.log(`PIN de fixture aislada: ${ride?.pin ?? 'sin viaje en llegada'}`);
} else if (mode !== 'ride') {
  const [active] = await sql`select id from rides where driver_id = ${account.driver_id} and status in ('accepted', 'arrived', 'in_progress') limit 1`;
  if (active) throw new Error('Terminá el viaje sintético antes de cambiar el estado.');
  await sql`update driver_accounts set status = ${mode}, updated_at = now() where id = ${account.id}`;
  await sql`update drivers set is_online = false where id = ${account.driver_id}`;
  console.log(`Cuenta sintética: ${mode}. Reabrí la app para reconciliar.`);
} else {
  const token = newSessionToken();
  const [session] = await sql`insert into driver_sessions (account_id, token_hash, expires_at) values (${account.id}, ${sha256(token)}, now() + interval '10 minutes') returning id`;
  async function call<T>(method: string, path: string, body?: unknown, auth = token): Promise<T> {
    const response = await app.request(path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth}` }, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json();
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return data as T;
  }
  try {
    const at = { lat: -27.4862, lng: -55.1196, title: 'Plaza San Martín' };
    await call('POST', '/v1/driver/online', at);
    const otp = await call<{ phone: string; devCode: string }>('POST', '/v1/auth/otp/start', { phone: '11 0000 0089' }, '');
    const rider = await call<{ token: string }>('POST', '/v1/auth/otp/verify', { phone: otp.phone, code: otp.devCode }, '');
    const quote = await call<{ id: string }>('POST', '/v1/quotes', { origin: at, destination: { lat: -27.4765, lng: -55.1335, title: 'Terminal de Ómnibus' } }, rider.token);
    const { ride } = await call<{ ride: { id: string; pin: string } }>('POST', '/v1/rides', { quoteId: quote.id, rideType: 'auto', paymentMethod: 'cash' }, rider.token);
    await call('POST', '/v1/driver/location', at);
    await call('POST', `/v1/driver/offers/${ride.id}/accept`);
    await call('POST', `/v1/driver/rides/${ride.id}/arrive`);
    await call('POST', `/v1/rides/${ride.id}/messages`, { body: 'Estoy en la entrada de la plaza.' }, rider.token);
    const current = await call<{ ride: { pin: string } }>('GET', `/v1/rides/${ride.id}`, undefined, rider.token);
    console.log(`Viaje sintético en llegada. PIN de prueba: ${current.ride.pin}.`);
  } finally {
    await sql`update driver_sessions set revoked_at = now() where id = ${session!.id}`;
  }
}
