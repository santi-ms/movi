import assert from 'node:assert/strict';
import { randomInt, randomUUID, createHmac } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with { type: 'json' };
assertIntegrationTarget(process.env, [], target);
process.env.SIMULATED_DRIVERS = 'false';
process.env.GOOGLE_MAPS_API_KEY = '';
process.env.MP_ACCESS_TOKEN = '';
process.env.TWILIO_ACCOUNT_SID = '';
process.env.TWILIO_AUTH_TOKEN = '';
const { app } = await import('../src/api.js');
const { db } = await import('../src/db.js');
const { env } = await import('../src/env.js');
const { sha256, newSessionToken } = await import('../src/lib/crypto.js');
const { currentOrNewOffer, rejectOffer } = await import('../src/services/dispatch.js');
const { todayInAr } = await import('../src/services/drivers.js');
const sql = db();
const users: string[] = [], drivers: string[] = [], quotes: string[] = [], ops: string[] = [];
const riders: string[] = [], driverTokens: string[] = [];
const phones: string[] = [];
let passed = 0, preferences = 0, preferenceFails = false;
let payment: Record<string,unknown> = {};
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (url.startsWith('https://router.project-osrm.org/')) return Response.json({ routes: [{ geometry: '??', distance: 1000, duration: 120 }] });
  if (url === 'https://api.mercadopago.com/checkout/preferences') {
    preferences++;
    if (preferenceFails) throw new Error('synthetic timeout');
    return Response.json({ id: 'test-' + randomUUID(), init_point: 'https://sandbox.mercadopago.com.ar/test' });
  }
  if (url.startsWith('https://api.mercadopago.com/v1/payments/')) return Response.json(payment);
  // Solo DB autorizada; cualquier otro proveedor inesperado se rechaza.
  if (new URL(url).hostname.endsWith('.neon.tech')) return realFetch(input, init);
  throw new Error('Proveedor externo no permitido en esta suite');
};
async function call(path: string, token = '', body?: unknown, method = 'POST', headers: Record<string,string> = {}) {
  const res = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  return { status: res.status, body: await res.json() as any };
}
const check = (name: string) => console.log(`OK ${++passed}: ${name}`);
const burst = <T>(fn: () => Promise<T>, count = 8) => Promise.all(Array.from({ length: count }, fn));
async function request(i: number, extra = {}) {
  return call('/v1/rides', riders[i], { quoteId: quotes[i], rideType: 'auto', paymentMethod: 'cash', ...extra });
}
try {
  const [city] = await sql`select id from cities order by id limit 1`;
  assert.ok(city);
  for (let i = 0; i < 4; i++) {
    const phone = `+549110005${String(randomInt(0,10000)).padStart(4,'0')}`;
    assert.equal((await sql`select id from users where phone = ${phone} union select id from driver_accounts where phone = ${phone}`).length, 0);
    phones.push(phone);
    const [u] = await sql`insert into users(phone,first_name) values(${phone},'Sintético concurrencia') returning id`;
    users.push(u!.id as string);
    const token = newSessionToken(); riders.push(token);
    await sql`insert into sessions(user_id,token_hash,expires_at) values(${u!.id},${sha256(token)},now()+interval '1 hour')`;
    const [q] = await sql`insert into quotes(user_id,city_id,origin_lat,origin_lng,origin_title,dest_lat,dest_lng,dest_title,distance_m,duration_s,polyline,prices,expires_at)
      values(${u!.id},${city!.id},0,0,'Fixture origen',0.01,0.01,'Fixture destino',1000,120,'??','[{"rideType":"auto","price":1200}]'::jsonb,now()+interval '1 hour') returning id`;
    quotes.push(q!.id as string);
    if (i < 2) {
      const [d] = await sql`insert into drivers(first_name,last_name,ride_type,vehicle_make,vehicle_model,vehicle_color,plate,is_simulated,is_online,last_lat,last_lng,location_at,app_seen_at)
        values('Sintético','Concurrencia','auto','Prueba','Prueba','Negro',${'ZZ ' + i + '99 ZZ'},false,true,0,0,now(),now()) returning id`;
      drivers.push(d!.id as string);
      const [a] = await sql`insert into driver_accounts(phone,driver_id,status) values(${phone},${d!.id},'approved') returning id`;
      const dt = newSessionToken(); driverTokens.push(dt);
      await sql`insert into driver_sessions(account_id,token_hash,expires_at) values(${a!.id},${sha256(dt)},now()+interval '1 hour')`;
    }
  }
  const same = await burst(() => request(0));
  assert.ok(same.every(r => r.status === 201));
  const ride0 = same[0]!.body.ride.id as string;
  assert.equal(new Set(same.map(r => r.body.ride.id)).size,1);
  const ride1 = (await request(1)).body.ride.id as string;
  const ride2 = (await request(2)).body.ride.id as string;
  assert.equal((await call('/v1/rides',riders[3],{quoteId:quotes[0],rideType:'auto',paymentMethod:'cash'})).status,404);
  check('ocho pedidos iguales crean un viaje; cotización privada ajena rechazada');

  const refs = await burst(() => currentOrNewOffer(drivers[0]!));
  // Si el otro UUID gana el empate, el primero no recibe oferta: consultar ambos.
  const allRefs = await Promise.all([...drivers,...drivers,...drivers,...drivers].map(id => currentOrNewOffer(id)));
  const offered = await sql`select id,offer_driver_id from rides where id = any(${[ride0,ride1,ride2]}::uuid[]) and offer_driver_id is not null`;
  assert.equal(offered.length,2);
  assert.equal(new Set(offered.map(r=>r.offer_driver_id)).size,2);
  assert.ok(refs.filter(Boolean).every(r => r!.rideId === refs.find(Boolean)!.rideId));
  assert.ok(allRefs.filter(Boolean).length > 0);
  check('polling paralelo y empate: máximo una oferta por conductor y por viaje');

  const first = offered[0]!;
  const di = drivers.indexOf(first.offer_driver_id as string);
  const acceptPath = `/v1/driver/offers/${first.id}/accept`;
  const accepted = await burst(() => call(acceptPath,driverTokens[di]));
  assert.ok(accepted.every(r => r.status === 200));
  const [offer] = await sql`select status from ride_offers where ride_id = ${first.id} and driver_id = ${drivers[di]!}`;
  assert.equal(offer!.status,'accepted');
  assert.equal((await call(acceptPath,driverTokens[1-di])).status,409);
  check('aceptación paralela idempotente, oferta y viaje confirmados juntos; otro conductor rechazado');

  const id = first.id as string, token = driverTokens[di]!;
  await sql`update rides set status = 'arrived', arrived_at = now(), pin_code = '1234', pin_attempts = 4 where id = ${id}`;
  const one = await call(`/v1/driver/rides/${id}/start`,token,{pin:'9999'});
  assert.equal(one.status,400); assert.match(one.body.error.message,/te queda 1 intento/);
  await burst(() => call(`/v1/driver/rides/${id}/start`,token,{pin:'9999'}),16);
  const [locked] = await sql`select pin_attempts from rides where id = ${id}`;
  assert.equal(locked!.pin_attempts,6);
  assert.equal((await call(`/v1/driver/rides/${id}/start`,token,{pin:'1234'})).status,429);
  check('PIN singular y dieciséis intentos concurrentes no superan el límite');

  await sql`update rides set pin_attempts = 0 where id = ${id}`;
  assert.equal((await call(`/v1/driver/rides/${id}/start`,token,{pin:'1234'})).status,200);
  assert.ok((await burst(() => call(`/v1/driver/rides/${id}/complete`,token))).every(r=>r.status===200));
  assert.ok((await burst(() => call(`/v1/driver/rides/${id}/cash`,token))).every(r=>r.status===200));
  const [completed] = await sql`select completed_at::text, paid_at::text, paid_amount from rides where id = ${id}`;
  const riderIndex = [ride0,ride1,ride2].indexOf(id);
  const rated = await burst(() => call(`/v1/rides/${id}/rate`,riders[riderIndex],{rating:5,tip:100}));
  assert.ok(rated.every(r=>r.status===200));
  assert.equal((await call(`/v1/rides/${id}/rate`,riders[riderIndex],{rating:4,tip:200})).status,409);
  const [count] = await sql`select trips_count from drivers where id = ${drivers[di]!}`;
  assert.equal(count!.trips_count,1);
  const earnings = await call(`/v1/driver/earnings?date=${todayInAr()}`,token,undefined,'GET');
  assert.equal(earnings.body.totals.total,1300); assert.equal(earnings.body.totals.tips,100);
  assert.equal(earnings.body.totals.collected,1200);assert.equal(earnings.body.totals.outstanding,100);
  const history = await call('/v1/driver/history',token,undefined,'GET');
  const item = history.body.rides.find((r:any)=>r.id===id);
  assert.equal(item.fare + item.tip,1300);
  await call(`/v1/driver/rides/${id}/cash`,token);
  const [unchanged] = await sql`select completed_at::text,paid_at::text,paid_amount from rides where id = ${id}`;
  assert.deepEqual(unchanged,completed);
  await sql`update quotes set expires_at = now()-interval '1 hour' where id = ${quotes[riderIndex]!}`;
  assert.equal((await request(riderIndex)).body.ride.id,id);
  assert.equal((await request(riderIndex,{paymentMethod:'mercadopago'})).status,409);
  check('fin/cobro/calificación repetidos: un conteo; propina tardía coherente, recibo e idempotencia conservados');

  const second = offered.find(r=>r.id!==id)!;
  const dj = drivers.indexOf(second.offer_driver_id as string);
  await sql`update rides set offer_expires_at = now()-interval '1 second' where id = ${second.id}`;
  assert.equal((await call(`/v1/driver/offers/${second.id}/accept`,driverTokens[dj])).status,409);
  await sql`update drivers set location_at = now()-interval '1 minute' where id = ${drivers[dj]!}`;
  assert.equal(await currentOrNewOffer(drivers[dj]!),null);
  await sql`update drivers set location_at = now(),app_seen_at=now() where id = ${drivers[dj]!}`;
  await rejectOffer(second.id as string,drivers[dj]!);
  check('oferta vencida y pérdida de señal impiden aceptar/recibir pedidos');

  await sql`update drivers set location_at=now(),app_seen_at=now() where id=${drivers[di]!}`;
  const reassigned = await currentOrNewOffer(drivers[di]!);
  assert.equal(reassigned?.rideId,second.id);
  const secondRider = [ride0,ride1,ride2].indexOf(second.id as string);
  const race = await Promise.all([
    call(`/v1/driver/offers/${second.id}/accept`,token),
    call(`/v1/rides/${second.id}/cancel`,riders[secondRider]),
  ]);
  assert.equal(race[1]!.status,200);
  assert.ok([200,409].includes(race[0]!.status));
  const [canceled] = await sql`select status from rides where id=${second.id}`;
  assert.equal(canceled!.status,'canceled');
  check('rechazo reasigna al siguiente; cancelación concurrente no revive el viaje');

  // Operación: sesiones reales de rol operativo, sin exponer endpoint público de alta.
  const opTokens: string[] = [];
  for (const role of ['viewer','reviewer','admin']) {
    const [a] = await sql`insert into operation_accounts(label,role) values('Fixture concurrencia',${role}) returning id`;
    ops.push(a!.id as string); const t=newSessionToken();opTokens.push(t);
    await sql`insert into operation_sessions(account_id,token_hash,expires_at) values(${a!.id},${sha256(t)},now()+interval '1 hour')`;
  }
  assert.equal((await call('/v1/ops/drivers','',undefined,'GET')).status,401);
  assert.equal((await call('/v1/ops/drivers',token,undefined,'GET')).status,401);
  const [account] = await sql`select id from driver_accounts where driver_id = ${drivers[dj]!}`;
  const statusPath=`/v1/ops/drivers/${account!.id}/status`;
  const suspension={status:'suspended',reason:'Suspensión sintética de concurrencia'};
  assert.equal((await call(statusPath,opTokens[0],suspension,'PATCH')).status,403);
  assert.equal((await call(statusPath,opTokens[1],suspension,'PATCH')).status,200);
  assert.equal((await call('/v1/ops/audit',opTokens[0],undefined,'GET')).status,403);
  const audit = await call('/v1/ops/audit',opTokens[2],undefined,'GET');
  assert.ok(audit.body.events.some((e:any)=>e.target_id===account!.id&&e.action==='driver.suspended'));
  assert.equal((await call('/v1/driver/state',driverTokens[dj],undefined,'GET')).status,403);
  // Every request rechecks account/session policy, including role changes.
  await sql`update operation_accounts set disabled_at=now() where id=${ops[1]!}`;
  assert.equal((await call(statusPath,opTokens[1],suspension,'PATCH')).status,401);
  await sql`update operation_accounts set disabled_at=null,role='viewer' where id=${ops[1]!}`;
  assert.equal((await call(statusPath,opTokens[1],suspension,'PATCH')).status,403);
  await sql`update operation_accounts set role='reviewer' where id=${ops[1]!}`;
  await sql`update operation_sessions set expires_at=now()-interval '1 second' where account_id=${ops[1]!}`;
  assert.equal((await call(statusPath,opTokens[1],suspension,'PATCH')).status,401);
  await sql`update operation_sessions set expires_at=now()+interval '1 hour' where account_id=${ops[1]!}`;
  const [auditCount]=await sql`select count(*)::int as n from operation_audit where actor_id=${ops[1]!}`;
  assert.equal(auditCount!.n,1,'denied operations must not append an audit event');
  await call('/v1/ops/logout',opTokens[1]);
  assert.equal((await call(statusPath,opTokens[1],suspension,'PATCH')).status,401);
  check('operación: roles, suspensión auditada, deshabilitación/expiración/cambio de rol efectivos, denegaciones sin auditoría y logout');

  // El cuarto pedido es independiente de la fixture de efectivo.
  const fourth = await request(3,{paymentMethod:'mercadopago'});assert.equal(fourth.status,201);
  const mpId = fourth.body.ride.id as string;
  await sql`update rides set status='completed',completed_at=now(),final_price=1200 where id=${mpId}`;
  env.mpAccessToken='synthetic-provider-token';env.mpWebhookSecret='synthetic-signature-secret';
  const checkoutPath=`/v1/rides/${mpId}/pay/mercadopago`;
  const links=await burst(()=>call(checkoutPath,riders[3]));
  assert.ok(links.every(r=>[200,409].includes(r.status)));
  assert.equal(preferences,1);assert.equal((await call(checkoutPath,riders[3])).status,200);
  assert.equal((await call(`/v1/rides/${mpId}/rate`,riders[3],{rating:5,tip:100})).status,409);
  check('checkout paralelo reserva un importe y una preferencia; no se modifica después la propina');
  const paymentId='990001';const ts=String(Math.floor(Date.now()/1000)),requestId=randomUUID();
  const sig=createHmac('sha256',env.mpWebhookSecret).update(`id:${paymentId};request-id:${requestId};ts:${ts};`).digest('hex');
  const webhookPath=`/v1/webhooks/mercadopago?data.id=${paymentId}`;
  const hook=()=>call(webhookPath,'',{type:'payment',data:{id:paymentId}},'POST',{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${sig}`});
  payment={id:paymentId,status:'approved',external_reference:mpId,currency_id:'ARS',transaction_amount:1200};
  assert.equal((await call(webhookPath,'',{type:'payment',data:{id:paymentId}})).status,401);
  payment.currency_id='USD';assert.equal((await hook()).status,422);
  payment.currency_id='ARS';payment.transaction_amount=1;assert.equal((await hook()).status,422);
  payment.transaction_amount=1200;assert.ok((await burst(hook)).every(r=>r.status===200));
  assert.equal((await sql`select provider_id from payment_receipts where ride_id=${mpId}`).length,1);
  payment.status='rejected';assert.equal((await hook()).status,200);
  const [paid]=await sql`select payment_status,paid_amount from rides where id=${mpId}`;
  assert.equal(paid!.payment_status,'paid');assert.equal(Number(paid!.paid_amount),1200);
  assert.equal((await call(checkoutPath,riders[3])).status,409);
  check('webhook firmado: monto/moneda verificados, ocho duplicados una constancia, evento viejo no revierte pago');

  // Simular respuesta perdida del proveedor en el viaje cancelado de esta fixture.
  await sql`update rides set status='completed',completed_at=now(),final_price=1200,payment_method='mercadopago',payment_status='pending' where id=${second.id}`;
  preferenceFails=true;
  const failedPath=`/v1/rides/${second.id}/pay/mercadopago`;
  assert.equal((await call(failedPath,riders[secondRider])).status,502);
  const callsBefore=preferences;
  assert.equal((await call(failedPath,riders[secondRider])).status,409);
  assert.equal(preferences,callsBefore);
  check('timeout de checkout queda incierto y no repite la operación externa');

  const remaining = [ride0,ride1,ride2].find(r=>r!==id&&r!==second.id)!;
  await sql`update drivers set location_at=now(),app_seen_at=now() where id=${drivers[di]!}`;
  assert.equal((await currentOrNewOffer(drivers[di]!))?.rideId,remaining);
  const [taking,loggingOut] = await Promise.all([
    call(`/v1/driver/offers/${remaining}/accept`,token),call('/v1/driver/auth/logout',token),
  ]);
  const [afterRace] = await sql`select status from rides where id=${remaining}`;
  if(loggingOut.status===200) {
    assert.equal(taking.status,409);assert.equal(afterRace!.status,'searching');
  } else {
    assert.equal(loggingOut.status,409);assert.equal(taking.status,200);assert.equal(afterRace!.status,'accepted');
    await call(`/v1/rides/${remaining}/cancel`,riders[[ride0,ride1,ride2].indexOf(remaining)]);
    assert.equal((await call('/v1/driver/auth/logout',token)).status,200);
  }
  assert.equal((await call('/v1/driver/state',token,undefined,'GET')).status,401);
  check('logout y aceptación concurrentes: revoca y libera, o conserva la sesión del viaje activo');
} finally {
  env.mpAccessToken='';env.mpWebhookSecret='';
  await sql.transaction(q=>[
    q`delete from operation_audit where actor_id=any(${ops}::uuid[])`,
    q`delete from operation_accounts where id=any(${ops}::uuid[])`,
    q`delete from rides where rider_id=any(${users}::uuid[])`,
    q`delete from quotes where id=any(${quotes}::uuid[])`,
    q`delete from driver_accounts where phone=any(${phones}::text[])`,
    q`delete from drivers where id=any(${drivers}::uuid[])`,
    q`delete from users where id=any(${users}::uuid[])`,
  ]);
  globalThis.fetch=realFetch;
  assert.equal((await sql`select id from users where id=any(${users}::uuid[]) union select id from drivers where id=any(${drivers}::uuid[]) union select id from operation_accounts where id=any(${ops}::uuid[])`).length,0);
  console.log('Fixtures propias eliminadas de movi_test; no SMS ni Mercado Pago reales.');
}
console.log(`Consistencia: ${passed} escenarios OK.`);
