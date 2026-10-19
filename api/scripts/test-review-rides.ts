import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { assertIntegrationTarget } from './lib/integration-guard.js';
import target from '../integration-target.json' with {type:'json'};
assertIntegrationTarget(process.env,[],target);
// Always the guarded movi_test connection; only this process uses demo policies.
Object.assign(process.env,{SIMULATED_DRIVERS:'false',DRIVER_AUTO_APPROVE:'false',GOOGLE_MAPS_API_KEY:'',MP_ACCESS_TOKEN:'',TWILIO_ACCOUNT_SID:'',TWILIO_AUTH_TOKEN:''});
const {db}=await import('../src/db.js');const sql=db();
const {env}=await import('../src/env.js');
const {newSessionToken,sha256}=await import('../src/lib/crypto.js');
const {encodePolyline}=await import('../src/lib/geo.js');
const {REVIEW_PICKUP}=await import('../src/services/review-rides.js');
const accounts:string[]=[],drivers:string[]=[],phones:string[]=[],tokens:string[]=[];
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.hostname==='router.project-osrm.org')return Response.json({routes:[{geometry:encodePolyline([REVIEW_PICKUP,REVIEW_PICKUP]),distance:0,duration:30}]});
  if(url.hostname.endsWith('.neon.tech')||url.hostname==='127.0.0.1')return originalFetch(input,init);
  throw Error('Proveedor externo no autorizado');
};
const {app}=await import('../src/api.js');
async function call(path:string,token:string,body?:unknown,method='POST') {
  const r=await app.request('/v1/driver'+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:method==='GET'?undefined:JSON.stringify(body??{})});
  return {status:r.status,body:await r.json() as any};
}
let passed=0;const ok=(s:string)=>console.log(`OK ${++passed}: ${s}`);
try{
  const candidates=Array.from({length:20},(_,i)=>`+54911000000${30+i}`);
  const occupied=await sql`select phone from users where phone=any(${candidates}::text[]) union select phone from driver_accounts where phone=any(${candidates}::text[])`;
  phones.push(...candidates.filter(p=>!occupied.some(r=>r.phone===p)).slice(0,3));assert.equal(phones.length,3);
  Object.assign(env,{mode:'demo',demoReviewRides:true,reviewDriverPhone:phones[0]!,demoPhones:phones,reviewRidePin:String(randomInt(0,10000)).padStart(4,'0')});
  for(let i=0;i<3;i++){
    const [a]=await sql`insert into driver_accounts(phone,is_review,status) values(${phones[i]!},${i!==1},'approved') returning id`;
    accounts.push(a!.id as string);const token=newSessionToken();tokens.push(token);
    await sql`insert into driver_sessions(account_id,token_hash,expires_at) values(${a!.id},${sha256(token)},now()+interval '1 hour')`;
    const p=await call('/profile',token,{firstName:'Fixture',lastName:'Revisión',rideType:'auto',vehicle:{make:'Demo',model:'Demo',color:'Amarillo',plate:'ZZ999ZZ'}},'PUT');
    assert.equal(p.status,200);drivers.push(p.body.driver.id);
    await sql`update driver_accounts set status='approved' where id=${a!.id}`;
  }
  const [review,normal,wrong]=tokens as [string,string,string];
  const online=()=>call('/online',review,{lat:37.78,lng:-122.4});
  const concurrent=await Promise.all(Array.from({length:8},online));assert.ok(concurrent.every(r=>r.status===200));
  const ids=concurrent.map(r=>r.body.state.offer?.rideId);assert.ok(ids[0]);assert.equal(new Set(ids).size,1);const id=ids[0] as string;
  assert.equal((await sql`select id from rides where review_driver_account_id=${accounts[0]!}`).length,1);
  assert.equal(concurrent[0]!.body.state.location.lat,REVIEW_PICKUP.lat);
  assert.equal(concurrent[0]!.body.state.offer.rider.firstName,'Pasajero demo');
  assert.equal(concurrent[0]!.body.state.offer.pin,undefined);ok('ocho conexiones desde otro país: un pedido, GPS virtual y ningún PIN expuesto');
  for(const token of [normal,wrong]){
    const r=await call('/online',token,REVIEW_PICKUP);assert.equal(r.status,200);assert.equal(r.body.state.offer,null);
    assert.equal((await call(`/offers/${id}/accept`,token)).status,409);
  }
  await sql`update driver_accounts set is_review=false where id=${accounts[0]!}`;
  assert.equal((await online()).body.state.offer,null);
  await sql`update driver_accounts set is_review=true where id=${accounts[0]!}`;
  env.demoReviewRides=false;assert.equal((await online()).body.state.offer,null);env.demoReviewRides=true;
  env.mode='production';assert.equal((await online()).status,401);env.mode='demo';
  ok('aislamiento por marca, teléfono, flag y producción; otros conductores no reciben ni aceptan el pedido');
  await sql`update rides set offer_expires_at=now()-interval '1 minute' where id=${id}`;
  assert.equal((await call('/state',review,undefined,'GET')).body.state.offer.rideId,id);
  assert.equal((await call(`/offers/${id}/accept`,review)).status,200);
  assert.equal((await online()).body.state.ride.id,id);
  assert.equal((await call(`/rides/${id}/arrive`,review)).status,200);
  const badPin=env.reviewRidePin==='0000'?'0001':'0000';
  assert.equal((await call(`/rides/${id}/start`,review,{pin:badPin})).status,400);
  assert.equal((await call(`/rides/${id}/start`,review,{pin:env.reviewRidePin})).status,200);
  assert.equal((await call(`/rides/${id}/complete`,review)).status,200);
  assert.equal((await online()).body.state.toCollect.id,id);
  assert.equal((await sql`select id from rides where review_driver_account_id=${accounts[0]!}`).length,1);
  assert.equal((await call(`/rides/${id}/cash`,review)).status,200);
  assert.equal((await call(`/rides/${id}/cash`,review)).status,200);
  const earnings=await call('/earnings',review,undefined,'GET');assert.equal(earnings.status,200);
  assert.equal(earnings.body.totals.total,1200);assert.equal(earnings.body.totals.collected,1200);ok('oferta vencida recuperable, aceptar/Llegué/PIN/fin/efectivo y ganancias coherentes');
  const next=(await online()).body.state.offer.rideId;assert.notEqual(next,id);
  assert.equal((await call(`/offers/${next}/reject`,review)).body.state.offer,null);
  const third=(await online()).body.state.offer.rideId;assert.notEqual(third,next);
  await call('/offline',review);assert.equal((await call('/state',review,undefined,'GET')).body.state.offer,null);
  await online();await call('/auth/logout',review);
  // Reconnect with a separate valid session after logout releases the offer.
  const token=newSessionToken();await sql`insert into driver_sessions(account_id,token_hash,expires_at) values(${accounts[0]!},${sha256(token)},now()+interval '1 hour')`;
  assert.ok((await call('/online',token,REVIEW_PICKUP)).body.state.offer);
  ok('cobro habilita siguiente práctica; rechazo/offline/logout permiten reconectar sin duplicados');
}catch(error){console.error('Fallo de escenario:',error instanceof Error?error.stack?.split('\n').slice(1,4).join('\n'):'error');throw error;}finally{
  console.log('Limpieza: viajes propios');
  await sql`delete from rides where review_driver_account_id=any(${accounts}::uuid[])`;
  console.log('Limpieza: cuentas propias');
  await sql`delete from driver_accounts where id=any(${accounts}::uuid[])`;
  console.log('Limpieza: fichas propias');
  await sql`delete from drivers where id=any(${drivers}::uuid[])`;
  globalThis.fetch=originalFetch;
}
console.log(`${passed} escenarios de revisión pasaron; fixtures eliminadas, sin cambios de producción.`);
