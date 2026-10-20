import assert from 'node:assert/strict';
import {sql,call,passenger,driver,ride,cleanup,owned,fixture} from './lib/qa.js';
import {currentOrNewOffer,hasAvailableDriver} from '../src/services/dispatch.js';

/** Bloquear usuarios: la otra persona de un viaje compartido deja de coincidir en el despacho, en los dos sentidos. */
let n=0;const ok=(s:string)=>console.log(`BLOQUEOS ${++n}: ${s}`);
const ORIGIN={lat:-27.4862,lng:-55.1196};
const online=async(d:{driverId:string},dLat=0)=>{await sql`update drivers set is_online=true,last_lat=${ORIGIN.lat+dLat},last_lng=${ORIGIN.lng},location_at=now(),app_seen_at=now() where id=${d.driverId}`;};
const offline=async(d:{driverId:string})=>{await sql`update drivers set is_online=false where id=${d.driverId}`;};
const reset=async()=>{await sql`update rides set status='canceled',canceled_at=now(),canceled_by='system',offer_driver_id=null,offer_expires_at=null where rider_id=any(${owned.users}::uuid[]) and status in('searching','accepted','arrived','in_progress')`;};
const state=async(id:string)=>{const [r]=await sql`select status,driver_id,offer_driver_id from rides where id=${id}`;return r!;};
const blocksOf=async(riderId:string)=>(await sql`select driver_id,blocked_by from user_blocks where rider_id=${riderId}`);
const nearby=async(token:string)=>((await call(`/v1/drivers/nearby?lat=${ORIGIN.lat}&lng=${ORIGIN.lng}`,token,undefined,'GET')).body.drivers as {id:string}[]).map(d=>d.id);
try{
 const p=await passenger(),p2=await passenger();
 const dA=await driver('approved'),dB=await driver('approved');

 // 1. El pasajero bloquea al conductor de un viaje; es idempotente y la lista no filtra datos de más
 const done=await ride(p.id,dA.driverId,'completed');
 const b1=await call(`/v1/rides/${done}/block`,p.token);
 assert.equal(b1.status,200);assert.equal(b1.body.blocked,true);assert.ok(b1.body.id);
 const again=await call(`/v1/rides/${done}/block`,p.token);
 assert.equal(again.status,200);assert.equal(again.body.id,b1.body.id);
 assert.equal((await blocksOf(p.id)).length,1);
 const list=await call('/v1/blocks',p.token,undefined,'GET');
 assert.equal(list.status,200);assert.equal(list.body.blocks.length,1);
 const item=list.body.blocks[0];
 assert.deepEqual(Object.keys(item).sort(),['createdAt','driver','id']);
 assert.deepEqual(Object.keys(item.driver).sort(),['firstName','vehicle']);
 assert.deepEqual(Object.keys(item.driver.vehicle).sort(),['make','model','plate']);
 const text=JSON.stringify(list.body);
 assert.equal(text.includes(dA.driverId),false);assert.equal(text.includes('+5491100000035'),false);
 ok('el pasajero bloquea al conductor del viaje (idempotente) y la lista solo muestra nombre y vehículo, sin identificadores ni teléfono');

 // 2. Validaciones y permisos
 assert.equal((await call(`/v1/rides/${done}/block`,p2.token)).status,404);
 assert.equal((await call('/v1/rides/no-es-un-uuid/block',p.token)).status,404);
 assert.equal((await call('/v1/rides/00000000-0000-4000-8000-000000000000/block',p.token)).status,404);
 assert.equal((await call(`/v1/rides/${done}/block`,'')).status,401);
 const noDriver=await ride(p.id,null,'searching');
 const nd=await call(`/v1/rides/${noDriver}/block`,p.token);
 assert.equal(nd.status,409);assert.equal(nd.body.error.code,'no_counterpart');
 const [sim]=await sql`insert into drivers(city_id,first_name,last_name,phone,ride_type,vehicle_make,vehicle_model,vehicle_color,plate,is_simulated)
   values('obera',${fixture},'Simulado','+5491100000036','auto','QA','QA','Negro','ZZ 998 ZZ',true) returning id`;
 owned.drivers.push(sim!.id as string);
 const simRide=await ride(p.id,sim!.id as string,'completed');
 const sr=await call(`/v1/rides/${simRide}/block`,p.token);
 assert.equal(sr.status,409);assert.equal(sr.body.error.code,'not_blockable');
 assert.equal((await blocksOf(p.id)).length,1);
 ok('otra persona, un viaje ajeno o inexistente, sin sesión, sin conductor o con conductor simulado: nada se bloquea');
 await reset();

 // 3. Despacho: el conductor bloqueado no recibe los pedidos de ese pasajero, pero sí los de los demás
 await online(dA);await online(dB,0.002); // A está más cerca, pero está bloqueado por p
 const r1=await ride(p.id,null,'searching');
 assert.equal(await currentOrNewOffer(dA.driverId),null);
 assert.equal((await currentOrNewOffer(dB.driverId))?.rideId,r1);
 assert.equal((await state(r1)).offer_driver_id,dB.driverId);
 await reset();
 const r2=await ride(p2.id,null,'searching'); // p2 no bloqueó a nadie: A es el más cercano
 assert.equal((await currentOrNewOffer(dA.driverId))?.rideId,r2);
 await reset();
 ok('el conductor bloqueado no recibe los pedidos de quien lo bloqueó (le toca al siguiente) y sigue recibiendo los de los demás');

 // 4. Si el único cercano es el bloqueado, no hay conductores para esa persona; en el mapa tampoco aparece
 await offline(dB);await online(dA);
 assert.equal(await hasAvailableDriver('auto',ORIGIN,null,p.id),false);
 assert.equal(await hasAvailableDriver('auto',ORIGIN,null,p2.id),true);
 assert.equal(await hasAvailableDriver('auto',ORIGIN,null,null),true);
 await online(dB,0.002);
 assert.equal(await hasAvailableDriver('auto',ORIGIN,null,p.id),true);
 const mine=await nearby(p.token),other=await nearby(p2.token),anon=await nearby('');
 assert.ok(!mine.includes(dA.driverId)&&mine.includes(dB.driverId));
 assert.ok(other.includes(dA.driverId)&&other.includes(dB.driverId));
 assert.ok(anon.includes(dA.driverId));
 ok('sin otro conductor cerca no hay disponibilidad para quien bloqueó; el mapa del pasajero oculta al bloqueado y no cambia para los demás');

 // 5. Una oferta pendiente se libera al bloquear, y una oferta vieja ya no se puede aceptar
 const p3=await passenger();
 const done3=await ride(p3.id,dA.driverId,'completed');
 await offline(dB);await online(dA);
 const r3=await ride(p3.id,null,'searching');
 assert.equal((await currentOrNewOffer(dA.driverId))?.rideId,r3);
 assert.equal((await state(r3)).offer_driver_id,dA.driverId);
 assert.equal((await call(`/v1/rides/${done3}/block`,p3.token)).status,200);
 const released=await state(r3);
 assert.equal(released.status,'searching');assert.equal(released.offer_driver_id,null);
 const [off]=await sql`select status from ride_offers where ride_id=${r3} and driver_id=${dA.driverId}`;
 assert.equal(off!.status,'rejected');
 assert.equal(await currentOrNewOffer(dA.driverId),null);
 await sql`update rides set offer_driver_id=${dA.driverId},offer_expires_at=now()+interval '20 seconds' where id=${r3}`; // oferta vieja que quedó colgada
 const stale=await call(`/v1/driver/offers/${r3}/accept`,dA.token);
 assert.equal(stale.status,409);assert.equal(stale.body.error.code,'offer_gone');
 const after=await state(r3);assert.notEqual(after.status,'accepted');assert.equal(after.driver_id,null);
 await reset();
 ok('al bloquear se libera la oferta en curso para el siguiente y, aunque quede una oferta vieja, aceptarla da 409');

 // 6. Un viaje ya aceptado o en curso no se toca
 const p4=await passenger(),dC=await driver('approved');
 const live=await ride(p4.id,dC.driverId,'in_progress');
 const blockLive=await call(`/v1/rides/${live}/block`,p4.token);
 assert.equal(blockLive.status,200);
 assert.equal((await state(live)).status,'in_progress');assert.equal((await state(live)).driver_id,dC.driverId);
 assert.equal((await call(`/v1/rides/${live}/messages`,p4.token,undefined,'GET')).status,200);
 await reset();
 ok('bloquear durante un viaje en curso no lo cancela ni lo cambia; el bloqueo rige para los próximos');

 // 7. El conductor bloquea al pasajero
 const doneB=await ride(p2.id,dB.driverId,'completed');
 const db1=await call(`/v1/driver/rides/${doneB}/block`,dB.token);
 assert.equal(db1.status,200);assert.equal(db1.body.blocked,true);
 assert.equal((await call(`/v1/driver/rides/${doneB}/block`,dB.token)).body.id,db1.body.id);
 assert.equal((await call(`/v1/driver/rides/${doneB}/block`,dA.token)).status,404);
 assert.equal((await call(`/v1/driver/rides/${doneB}/block`,p2.token)).status,401);
 assert.equal((await call(`/v1/driver/rides/${doneB}/block`,'')).status,401);
 assert.equal((await call('/v1/driver/rides/no-es-un-uuid/block',dB.token)).status,404);
 const dlist=await call('/v1/driver/blocks',dB.token,undefined,'GET');
 assert.equal(dlist.status,200);assert.equal(dlist.body.blocks.length,1);
 assert.deepEqual(Object.keys(dlist.body.blocks[0]).sort(),['createdAt','id','rider']);
 assert.deepEqual(Object.keys(dlist.body.blocks[0].rider),['firstName']);
 assert.equal(JSON.stringify(dlist.body).includes(p2.id),false);
 // cada lado ve solo lo que bloqueó él mismo
 assert.equal((await call('/v1/blocks',p2.token,undefined,'GET')).body.blocks.length,0);
 assert.equal((await call('/v1/driver/blocks',dA.token,undefined,'GET')).body.blocks.length,0);
 assert.equal((await call('/v1/blocks',p.token,undefined,'GET')).body.blocks.length,1);
 // despacho: B no recibe los pedidos de p2; A sí
 await online(dB);await offline(dA);
 const r4=await ride(p2.id,null,'searching');
 assert.equal(await currentOrNewOffer(dB.driverId),null);
 await offline(dB);await online(dA);
 assert.equal((await currentOrNewOffer(dA.driverId))?.rideId,r4);
 await reset();
 ok('el conductor bloquea al pasajero: no le llegan sus pedidos, cada lado ve solo sus propios bloqueos y no se cruzan los permisos');

 // 8. Una cuenta de conductor suspendida también puede bloquear y listar
 const p5=await passenger(),dS=await driver('approved');
 const doneS=await ride(p5.id,dS.driverId,'completed');
 await sql`update driver_accounts set status='suspended' where id=${dS.id}`;
 assert.equal((await call(`/v1/driver/rides/${doneS}/block`,dS.token)).status,200);
 assert.equal((await call('/v1/driver/blocks',dS.token,undefined,'GET')).body.blocks.length,1);
 ok('una cuenta de conductor suspendida igual puede bloquear y ver sus bloqueos');

 // 9. Desbloquear: solo quien bloqueó, y el despacho vuelve a la normalidad
 const bid=b1.body.id as string,did=db1.body.id as string;
 assert.equal((await call(`/v1/blocks/${did}`,p.token,undefined,'DELETE')).status,404); // bloqueo hecho por un conductor
 assert.equal((await call(`/v1/driver/blocks/${bid}`,dB.token,undefined,'DELETE')).status,404); // bloqueo hecho por un pasajero
 assert.equal((await call(`/v1/blocks/${bid}`,p2.token,undefined,'DELETE')).status,404);
 assert.equal((await call(`/v1/driver/blocks/${bid}`,dA.token,undefined,'DELETE')).status,404);
 assert.equal((await call('/v1/blocks/no-es-un-uuid',p.token,undefined,'DELETE')).status,404);
 assert.equal((await call(`/v1/blocks/${bid}`,'',undefined,'DELETE')).status,401);
 assert.equal((await blocksOf(p.id)).length,1);
 assert.equal((await call(`/v1/blocks/${bid}`,p.token,undefined,'DELETE')).status,200);
 assert.equal((await call(`/v1/blocks/${bid}`,p.token,undefined,'DELETE')).status,404);
 assert.equal((await call('/v1/blocks',p.token,undefined,'GET')).body.blocks.length,0);
 await online(dA);await offline(dB);
 const r5=await ride(p.id,null,'searching');
 assert.equal((await currentOrNewOffer(dA.driverId))?.rideId,r5);
 await reset();
 assert.equal((await call(`/v1/driver/blocks/${did}`,dB.token,undefined,'DELETE')).status,200);
 await online(dB);await offline(dA);
 const r6=await ride(p2.id,null,'searching');
 assert.equal((await currentOrNewOffer(dB.driverId))?.rideId,r6);
 await reset();
 ok('solo quien bloqueó puede desbloquear (si no, 404 sin dar pistas) y al desbloquear vuelven a coincidir');

 // 10. Los dos se bloquean: desbloquear uno no alcanza
 await call(`/v1/rides/${done}/block`,p.token);
 const dBlockP=await call(`/v1/driver/rides/${done}/block`,dA.token);
 assert.equal(dBlockP.status,200);
 assert.equal((await blocksOf(p.id)).length,2);
 const mineAgain=(await call('/v1/blocks',p.token,undefined,'GET')).body.blocks[0].id as string;
 assert.equal((await call(`/v1/blocks/${mineAgain}`,p.token,undefined,'DELETE')).status,200);
 await online(dA);await offline(dB);
 await ride(p.id,null,'searching');
 assert.equal(await currentOrNewOffer(dA.driverId),null);
 await reset();
 ok('si los dos se bloquean, al desbloquear uno el otro bloqueo sigue vigente');

 // 11. Tope de 50 bloqueos por persona
 const pl=await passenger();
 const ids=(await sql`insert into drivers(city_id,first_name,last_name,phone,ride_type,vehicle_make,vehicle_model,vehicle_color,plate,is_simulated)
   select 'obera',${fixture},'Synthetic','+5491100000035','auto','QA','QA','Negro','ZZ 999 ZZ',false from generate_series(1,50) returning id`).map(r=>r.id as string);
 owned.drivers.push(...ids);
 await sql`insert into user_blocks(rider_id,driver_id,blocked_by) select ${pl.id}::uuid,d,'rider' from unnest(${ids}::uuid[]) d`;
 const extra=await ride(pl.id,dA.driverId,'completed');
 const over=await call(`/v1/rides/${extra}/block`,pl.token);
 assert.equal(over.status,409);assert.equal(over.body.error.code,'block_limit');
 assert.equal((await sql`select count(*)::int c from user_blocks where rider_id=${pl.id} and blocked_by='rider'`)[0]!.c,50);
 const sameAgain=await ride(pl.id,ids[0]!,'completed');
 assert.equal((await call(`/v1/rides/${sameAgain}/block`,pl.token)).status,200); // ya estaba: no cuenta como uno nuevo
 assert.equal((await call(`/v1/driver/rides/${extra}/block`,dA.token)).status,200); // el tope del conductor es aparte
 const first=(await call('/v1/blocks',pl.token,undefined,'GET')).body.blocks[0].id as string;
 assert.equal((await call(`/v1/blocks/${first}`,pl.token,undefined,'DELETE')).status,200);
 assert.equal((await call(`/v1/rides/${extra}/block`,pl.token)).status,200);
 ok('el tope es de 50 por persona: el 51 da 409, repetir uno existente no cuenta y al desbloquear se puede sumar otro');

 // 12. Carrera entre aceptar y bloquear: nunca queda una oferta colgada al conductor bloqueado
 let accepted=0,released2=0;
 for(let i=0;i<6;i++){
  const pi=await passenger();
  const prior=await ride(pi.id,dA.driverId,'completed');
  await offline(dB);await online(dA);
  const ri=await ride(pi.id,null,'searching');
  assert.equal((await currentOrNewOffer(dA.driverId))?.rideId,ri);
  const [acc,blk]=await Promise.all([call(`/v1/driver/offers/${ri}/accept`,dA.token),call(`/v1/rides/${prior}/block`,pi.token)]);
  assert.equal(blk.status,200);
  assert.ok([200,409].includes(acc.status),`aceptar respondió ${acc.status}`);
  const s=await state(ri);
  if(acc.status===200){assert.equal(s.status,'accepted');assert.equal(s.driver_id,dA.driverId);accepted++;}
  else{assert.equal(s.status,'searching');assert.equal(s.driver_id,null);assert.equal(s.offer_driver_id,null);released2++;}
  assert.equal((await blocksOf(pi.id)).length,1);
  assert.equal(await currentOrNewOffer(dA.driverId),null);
  await reset();
 }
 ok(`6 carreras aceptar/bloquear: ${accepted} aceptadas antes del bloqueo y ${released2} liberadas; nunca queda la oferta colgada ni el viaje a medias`);

 // 13. Al eliminar la cuenta de cualquiera de los dos se borran sus bloqueos
 const pd=await passenger(),dd=await driver('approved');
 const doneD=await ride(pd.id,dd.driverId,'completed');
 assert.equal((await call(`/v1/rides/${doneD}/block`,pd.token)).status,200);
 assert.equal((await call(`/v1/driver/rides/${doneD}/block`,dd.token)).status,200);
 assert.equal((await blocksOf(pd.id)).length,2);
 assert.equal((await call('/v1/me',pd.token,undefined,'DELETE')).status,200);
 assert.equal((await blocksOf(pd.id)).length,0);
 assert.equal((await call('/v1/driver/blocks',dd.token,undefined,'GET')).body.blocks.length,0);
 const pe=await passenger(),de=await driver('approved');
 const doneE=await ride(pe.id,de.driverId,'completed');
 assert.equal((await call(`/v1/rides/${doneE}/block`,pe.token)).status,200);
 assert.equal((await call('/v1/driver/me',de.token,undefined,'DELETE')).status,200);
 assert.equal((await blocksOf(pe.id)).length,0);
 assert.equal((await call('/v1/blocks',pe.token,undefined,'GET')).body.blocks.length,0);
 ok('al eliminar la cuenta de la pasajera o del conductor se borran sus bloqueos y la otra persona no queda con datos suyos');
}finally{
 await cleanup();
}
console.log(`${n} grupos BLOQUEOS OK; solo movi_test con datos sintéticos.`);
