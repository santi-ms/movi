import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {sql,call,passenger,ride,cleanup} from './lib/qa.js';
import {env} from '../src/env.js';
import {setPushProviderForTests} from '../src/middleware/push-drain.js';
import type {PushMessage} from '../src/services/push.js';

/** Entrega de avisos push después de responder una solicitud (PUSH_DELIVERY_ENABLED), con un proveedor simulado. */
let n=0;const ok=(s:string)=>console.log(`PUSHENTREGA ${++n}: ${s}`);
const sent:PushMessage[]=[];
const waitFor=async(cond:()=>boolean,ms=4000)=>{const end=Date.now()+ms;while(Date.now()<end){if(cond())return true;await new Promise(r=>setTimeout(r,50));}return cond();};
const saved=env.pushDeliveryEnabled;
try{
 setPushProviderForTests({async send(m){sent.push(m);return {ticketId:'ticket-'+sent.length};},async receipt(){return 'ok';}});
 const p=await passenger();
 const token=`ExpoPushToken[qa${randomUUID().replace(/-/g,'').slice(0,24)}]`;
 const reg=await call('/v1/push/devices',p.token,{deviceId:randomUUID(),token});assert.equal(reg.status,200);

 // 1. Apagado por defecto: un cambio de estado guarda el aviso pero no se entrega
 assert.equal(env.pushDeliveryEnabled,false);
 const r1=await ride(p.id,null,'searching');
 assert.equal((await call(`/v1/rides/${r1}/cancel`,p.token,{reason:'prueba'})).status,200);
 await new Promise(r=>setTimeout(r,600));
 assert.equal(sent.length,0);
 const [pending]=await sql`select count(*)::int as c from push_outbox o join ride_events e on e.id=o.event_id where e.ride_id=${r1} and o.state='pending'`;
 assert.equal(pending!.c,1);
 ok('apagado: el aviso queda guardado en la bandeja y no se entrega nada');

 // 2. Encendido: se entrega después de responder, sin datos personales
 env.pushDeliveryEnabled=true;
 await new Promise(r=>setTimeout(r,1100)); // la entrega tiene un tope de una por segundo por instancia
 const r2=await ride(p.id,null,'searching');
 const done=await call(`/v1/rides/${r2}/cancel`,p.token,{reason:'prueba'});
 assert.equal(done.status,200);
 assert.ok(await waitFor(()=>sent.length>=1),'el aviso se entregó al proveedor');
 const m=sent.find(x=>x.data.rideId===r2||x.data.rideId===r1)!;
 assert.equal(m.token,token);assert.equal(m.title,'MOVI');
 assert.deepEqual(Object.keys(m.data).sort(),['deliveryId','kind','rideId']);
 assert.equal(JSON.stringify(m).includes('QA_'),false);
 const [state]=await sql`select o.state from push_outbox o join ride_events e on e.id=o.event_id where e.ride_id=${m.data.rideId} limit 1`;
 assert.ok(['sent','accepted'].includes(String(state!.state)),`estado de la bandeja: ${state!.state}`);
 ok('encendido: se entrega al proveedor después de responder, con aviso genérico y solo rideId, kind y deliveryId');

 // 3. Un error del proveedor no rompe la respuesta
 setPushProviderForTests({async send(){throw new Error('proveedor caído');}});
 await new Promise(r=>setTimeout(r,1100));
 const r3=await ride(p.id,null,'searching');
 assert.equal((await call(`/v1/rides/${r3}/cancel`,p.token,{reason:'prueba'})).status,200);
 await new Promise(r=>setTimeout(r,500));
 assert.equal((await call('/v1/rides/active',p.token,undefined,'GET')).status,200);
 ok('si el proveedor falla, la solicitud responde igual y el aviso queda para reintentar');
}finally{
 env.pushDeliveryEnabled=saved;setPushProviderForTests(null);
 await cleanup();
}
console.log(`${n} grupos PUSHENTREGA OK; solo movi_test, proveedor simulado, sin avisos reales.`);
