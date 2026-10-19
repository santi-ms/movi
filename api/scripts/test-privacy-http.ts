import assert from 'node:assert/strict';
import {randomInt} from 'node:crypto';
import {serve} from '@hono/node-server';
import {assertIntegrationTarget} from './lib/integration-guard.js';
import target from '../integration-target.json' with {type:'json'};
assertIntegrationTarget(process.env,[],target);
Object.assign(process.env,{SIMULATED_DRIVERS:'false',DRIVER_AUTO_APPROVE:'true',COVERAGE_MODE:'open',GOOGLE_MAPS_API_KEY:'',MP_ACCESS_TOKEN:'',TWILIO_ACCOUNT_SID:'',TWILIO_AUTH_TOKEN:''});
const {app}=await import('../src/api.js');const {db}=await import('../src/db.js');
const {newSessionToken,sha256}=await import('../src/lib/crypto.js');
const {encodePolyline}=await import('../src/lib/geo.js');const sql=db();
const phones:string[]=[],users:string[]=[],accounts:string[]=[],riderTokens:string[]=[],driverTokens:string[]=[],rideIds:string[]=[];
const realFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.hostname==='router.project-osrm.org')return Response.json({routes:[{geometry:encodePolyline([{lat:0,lng:0},{lat:.01,lng:.01}]),distance:1500,duration:180}]});
  if(url.hostname.endsWith('.neon.tech')||url.hostname==='127.0.0.1')return realFetch(input,init);
  throw Error('Proveedor externo no autorizado para este ensayo');
};
let base='';
const server=serve({fetch:app.fetch,hostname:'127.0.0.1',port:0},info=>{base=`http://127.0.0.1:${info.port}`;});
if(!base)await new Promise<void>(resolve=>server.once('listening',()=>resolve()));
if(!base){const address=server.address();assert.ok(address&&typeof address!=='string');base=`http://127.0.0.1:${address.port}`;}
let passed=0;const ok=(label:string)=>console.log(`OK ${++passed}: ${label}`);
async function call(path:string,token='',body?:unknown,method='POST'){
  const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:method==='GET'?undefined:JSON.stringify(body??{})});
  assert.ok(r.headers.get('x-request-id'));return {status:r.status,body:await r.json() as any};
}
const profile={firstName:'Sintético',lastName:'Privacidad',rideType:'auto',vehicle:{make:'Prueba',model:'Prueba',color:'Negro',plate:'ZZ999ZZ'}};
const quote=async(token:string)=>(await call('/v1/quotes',token,{origin:{lat:0,lng:0,title:'Fixture origen'},destination:{lat:.01,lng:.01,title:'Fixture destino'}})).body.id as string;
try{
  const candidates=Array.from({length:20},(_,i)=>`+54911000000${30+i}`);
  for(let i=candidates.length-1;i>0;i--){const j=randomInt(0,i+1);[candidates[i],candidates[j]]=[candidates[j]!,candidates[i]!];}
  const occupied=await sql`select phone from users where phone=any(${candidates}::text[]) union select phone from driver_accounts where phone=any(${candidates}::text[])`;
  const available=candidates.filter(p=>!occupied.some(r=>r.phone===p));
  if(available.length<3)throw Error('Faltan tres identidades libres del rango reservado a Codex; no se toca ninguna existente.');
  for(let i=0;i<3;i++){
    const phone=available[i]!;
    assert.equal((await sql`select id from users where phone=${phone} union select id from driver_accounts where phone=${phone}`).length,0);
    phones.push(phone);const [u]=await sql`insert into users(phone,first_name) values(${phone},'Fixture privacidad') returning id`;users.push(u!.id as string);
    const rt=newSessionToken();riderTokens.push(rt);await sql`insert into sessions(user_id,token_hash,expires_at) values(${u!.id},${sha256(rt)},now()+interval '1 hour')`;
    if(i<2){const [a]=await sql`insert into driver_accounts(phone) values(${phone}) returning id`;accounts.push(a!.id as string);
      const dt=newSessionToken();driverTokens.push(dt);await sql`insert into driver_sessions(account_id,token_hash,expires_at) values(${a!.id},${sha256(dt)},now()+interval '1 hour')`;}
  }
  const [rt,other]=riderTokens,[dt,dt2]=driverTokens;
  const profiles=await Promise.all(Array.from({length:6},()=>call('/v1/driver/profile',dt,profile,'PUT')));
  assert.ok(profiles.every(r=>r.status===200));assert.equal(new Set(profiles.map(r=>r.body.driver.id)).size,1);
  const driverId=profiles[0]!.body.driver.id as string;
  assert.equal((await sql`select id from drivers where phone=${phones[0]!}`).length,1);
  await call('/v1/driver/profile',dt2,profile,'PUT');
  for(const status of ['pending','suspended']){
    await sql`update driver_accounts set status=${status} where id=${accounts[1]!}`;
    assert.equal((await call('/v1/driver/state',dt2,undefined,'GET')).status,403);
  }
  await sql`update driver_accounts set status='approved' where id=${accounts[1]!}`;
  assert.equal((await call('/v1/driver/location',dt2,{lat:1,lng:1,background:true})).body.error.code,'tracking_inactive');
  const [notTracked]=await sql`select d.last_lat from drivers d join driver_accounts a on a.driver_id=d.id where a.id=${accounts[1]!}`;
  assert.equal(notTracked!.last_lat,null);
  assert.equal((await call('/v1/driver/me',rt,undefined,'GET')).status,401);
  assert.equal((await call('/v1/me',dt,undefined,'GET')).status,401);
  assert.equal((await call('/v1/rides/'+'-'.repeat(36),rt,undefined,'GET')).status,404);
  assert.equal((await call('/v1/me/places/invalid',rt,undefined,'DELETE')).status,400);
  ok('dos clientes HTTP conservan rol; seis perfiles paralelos crean una ficha; UUID inválido no genera 500');

  await call('/v1/driver/online',dt,{lat:0,lng:0});
  const q=await quote(rt!);const ordered=await call('/v1/rides',rt,{quoteId:q,rideType:'auto',paymentMethod:'cash',note:'Texto privado de fixture'});
  assert.equal(ordered.status,201);const id=ordered.body.ride.id as string;rideIds.push(id);
  for(const path of [`/v1/rides/${id}`,`/v1/rides/${id}/messages`])assert.equal((await call(path,other,undefined,'GET')).status,404);
  assert.equal((await call(`/v1/rides/${id}/cancel`,other)).status,404);
  assert.equal((await call(`/v1/driver/rides/${id}`,dt2,undefined,'GET')).status,404);
  const state=await call('/v1/driver/state',dt,undefined,'GET');assert.equal(state.body.state.offer.rideId,id);
  assert.equal((await call(`/v1/driver/offers/${id}/accept`,dt)).status,200);
  for(const [action,body] of [['arrive',{}],['start',{pin:'1234'}],['complete',{}],['cash',{}],['cancel',{}],['messages',{body:'Fixture ajena'}]] as const)assert.equal((await call(`/v1/driver/rides/${id}/${action}`,dt2,body)).status,404);
  for(const [action,body] of [['rate',{rating:5}],['messages',{body:'Fixture ajena'}],['pay/mercadopago',{}]] as const)assert.equal((await call(`/v1/rides/${id}/${action}`,other,body)).status,404);
  await sql`update drivers set last_lat=null where id=${driverId}`;
  assert.equal((await call(`/v1/driver/rides/${id}/arrive`,dt)).body.error.code,'gps_required');
  await sql`update drivers set last_lat=0 where id=${driverId}`;
  await sql`update drivers set location_at=now()-interval '1 minute' where id=${driverId}`;
  assert.equal((await call(`/v1/driver/rides/${id}/arrive`,dt)).body.error.code,'gps_required');
  await call('/v1/driver/location',dt,{lat:0,lng:0});
  assert.equal((await call(`/v1/driver/rides/${id}/arrive`,dt)).status,200);
  ok('propiedad HTTP, conductor ajeno rechazado y llegada requiere GPS reciente');

  await call(`/v1/rides/${id}/messages`,rt,{body:'Mensaje privado de prueba'});
  const pin=(await call(`/v1/rides/${id}`,rt,undefined,'GET')).body.ride.pin;
  assert.equal((await call(`/v1/driver/rides/${id}/start`,dt,{pin})).status,200);
  assert.equal((await call('/v1/me',rt,undefined,'DELETE')).status,409);
  assert.equal((await call('/v1/driver/me',dt,undefined,'DELETE')).status,409);
  assert.equal((await call('/v1/me',rt,undefined,'GET')).status,200);
  assert.equal((await call(`/v1/driver/rides/${id}/complete`,dt)).status,200);
  for(const [path,token] of [[`/v1/rides/${id}/messages`,rt],[`/v1/driver/rides/${id}/messages`,dt]] as const)assert.equal((await call(path,token,undefined,'GET')).body.error.code,'chat_closed');
  const end=await call(`/v1/driver/rides/${id}`,dt,undefined,'GET');assert.equal(end.body.ride.rider.phone,null);
  assert.equal((await call(`/v1/rides/${id}`,rt,undefined,'GET')).body.ride.driverLocation,null);
  await call('/v1/driver/offline',dt);
  assert.equal((await call('/v1/driver/location',dt,{lat:1,lng:1,background:true})).body.error.code,'tracking_inactive');
  await call('/v1/driver/online',dt,{lat:0,lng:0});
  ok('borrado no interrumpe viaje; chat cerrado y ubicación/teléfono ocultos al terminar');

  await call('/v1/me/places',rt,{label:'Fixture',address:'Dirección sintética',lat:0,lng:0});
  await sql`insert into waitlist(user_id,phone,city_name) values(${users[0]!},${phones[0]!},'Fixture')`;
  const extraToken=newSessionToken();await sql`insert into sessions(user_id,token_hash,expires_at) values(${users[0]!},${sha256(extraToken)},now()+interval '1 hour')`;
  assert.equal((await call('/v1/me',rt,undefined,'DELETE')).status,200);
  assert.equal((await call('/v1/me',extraToken,undefined,'GET')).status,401);
  assert.equal((await call('/v1/driver/me',dt,undefined,'GET')).status,200);
  for(const table of ['sessions','saved_places','quotes','waitlist'])assert.equal((await sql.query(`select 1 from ${table} where user_id=$1`,[users[0]])).length,0);
  assert.equal((await sql`select id from ride_messages where ride_id=${id}`).length,0);
  const [kept]=await sql`select rider_id,note,final_price,status from rides where id=${id}`;
  assert.equal(kept!.rider_id,null);assert.equal(kept!.note,null);assert.equal(kept!.status,'completed');assert.ok(kept!.final_price);
  ok('borrado pasajero limpia sesiones/lugares/cotizaciones/chat/nota; conserva otro modo y registro financiero');

  // Aceptación y borrado del conductor compiten con el mismo bloqueo.
  await call('/v1/driver/location',dt,{lat:0,lng:0});const q2=await quote(other!);
  const second=await call('/v1/rides',other,{quoteId:q2,rideType:'auto',paymentMethod:'cash'});assert.equal(second.status,201);const id2=second.body.ride.id as string;rideIds.push(id2);
  assert.equal((await call('/v1/driver/state',dt,undefined,'GET')).body.state.offer.rideId,id2);
  const [take,del]=await Promise.all([call(`/v1/driver/offers/${id2}/accept`,dt),call('/v1/driver/me',dt,undefined,'DELETE')]);
  if(del.status===200){assert.ok([401,409].includes(take.status));}
  else{assert.equal(del.status,409);assert.equal(take.status,200);await call(`/v1/rides/${id2}/cancel`,other);assert.equal((await call('/v1/driver/me',dt,undefined,'DELETE')).status,200);}
  assert.equal((await call('/v1/driver/location',dt,{lat:1,lng:1,background:true})).status,401);
  assert.equal((await sql`select id from drivers where id=${driverId}`).length,0);
  assert.equal((await sql`select id from driver_sessions where account_id=${accounts[0]!}`).length,0);
  ok('aceptar/borrar no deja viaje activo sin conductor; token revocado no puede guardar GPS');

  // Tercer pasajero: iniciar y eliminar compiten sobre la misma fila de viaje.
  await call('/v1/driver/online',dt2,{lat:0,lng:0});const thirdToken=riderTokens[2]!;
  const third=await call('/v1/rides',thirdToken,{quoteId:await quote(thirdToken),rideType:'auto',paymentMethod:'cash'});
  assert.equal(third.status,201);const id3=third.body.ride.id as string;rideIds.push(id3);
  await call('/v1/driver/state',dt2,undefined,'GET');assert.equal((await call(`/v1/driver/offers/${id3}/accept`,dt2)).status,200);
  assert.equal((await call(`/v1/driver/rides/${id3}/arrive`,dt2)).status,200);
  const thirdPin=(await call(`/v1/rides/${id3}`,thirdToken,undefined,'GET')).body.ride.pin;
  const [start,remove]=await Promise.all([call(`/v1/driver/rides/${id3}/start`,dt2,{pin:thirdPin}),call('/v1/me',thirdToken,undefined,'DELETE')]);
  if(remove.status===200){assert.equal(start.status,409);}
  else {assert.equal(remove.status,409);assert.equal(start.status,200);await call(`/v1/driver/rides/${id3}/complete`,dt2);assert.equal((await call('/v1/me',thirdToken,undefined,'DELETE')).status,200);}
  assert.equal((await call('/v1/me',thirdToken,undefined,'GET')).status,401);
  await call('/v1/driver/offline',dt2);
  ok('inicio/borrado de pasajero concurrentes: cancela antes de iniciar o preserva la cuenta durante el viaje');

  const raced=await Promise.all([call('/v1/driver/profile',dt2,profile,'PUT'),call('/v1/driver/me',dt2,undefined,'DELETE')]);
  assert.equal(raced[1]!.status,200);assert.ok([200,401].includes(raced[0]!.status));
  assert.equal((await sql`select id from drivers where phone=${phones[1]!}`).length,0);
  assert.equal((await call('/v1/me',other,undefined,'GET')).status,200);
  ok('perfil/borrado concurrentes no dejan ficha huérfana; el otro modo sigue independiente');
}finally{
  try{await sql.transaction(q=>[
    q`delete from rides where id=any(${rideIds}::uuid[])`,
    q`delete from ride_messages where ride_id in(select id from rides where rider_id=any(${users}::uuid[]))`,
    q`delete from rides where rider_id=any(${users}::uuid[]) or quote_id in(select id from quotes where user_id=any(${users}::uuid[]))`,
    q`delete from rides where driver_id in(select driver_id from driver_accounts where id=any(${accounts}::uuid[]))`,
    q`delete from quotes where user_id=any(${users}::uuid[])`,
    q`delete from drivers where phone=any(${phones}::text[])`,q`delete from driver_accounts where id=any(${accounts}::uuid[])`,
    q`delete from users where id=any(${users}::uuid[])`,
  ]);}finally{globalThis.fetch=realFetch;await new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
  assert.equal((await sql`select id from rides where id=any(${rideIds}::uuid[])`).length,0);
  console.log('Fixtures propias y servidor HTTP de puerto aleatorio cerrados.');
}
console.log(`Privacidad/HTTP: ${passed} escenarios OK.`);
