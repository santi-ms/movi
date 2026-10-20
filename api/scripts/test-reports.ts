import assert from 'node:assert/strict';
import {sql,call,operator,passenger,driver,ride,cleanup,owned} from './lib/qa.js';

/** Reportar un problema desde la app (pasajero y conductor): llega a operación como un incidente. */
let n=0;const ok=(s:string)=>console.log(`REPORTES ${++n}: ${s}`);
const rideIds:string[]=[];
try{
 const p=await passenger(),p2=await passenger(),d=await driver('approved'),d2=await driver('approved');
 const r=await ride(p.id,d.driverId,'completed');rideIds.push(r);

 // 1. El pasajero reporta (con y sin texto)
 const bare=await call(`/v1/rides/${r}/report`,p.token,{type:'safety'});
 assert.equal(bare.status,201);assert.ok(bare.body.id);
 const [inc]=await sql`select ride_id,reporter_mode,reporter_reference,type,severity,status,reporter_id from operation_incidents where id=${bare.body.id}`;
 assert.equal(inc!.reporter_mode,'rider');assert.equal(inc!.reporter_reference,p.id);assert.equal(inc!.type,'safety');assert.equal(inc!.severity,'high');assert.equal(inc!.status,'open');assert.equal(inc!.ride_id,r);assert.equal(inc!.reporter_id,null);
 const [note]=await sql`select body from operation_incident_notes where incident_id=${bare.body.id}`;assert.match(note!.body as string,/Seguridad/);
 const withText=await call(`/v1/rides/${r}/report`,p.token,{type:'payment',note:'Me cobraron de más en efectivo.'});
 assert.equal(withText.status,201);
 const [noted]=await sql`select body from operation_incident_notes where incident_id=${withText.body.id}`;assert.equal(noted!.body,'Me cobraron de más en efectivo.');
 ok('el pasajero reporta con y sin texto; queda abierto, con gravedad según el tipo y la nota como primera nota interna');

 // 2. Validaciones
 assert.equal((await call(`/v1/rides/${r}/report`,p.token,{type:'otra-cosa'})).status,400);
 assert.equal((await call(`/v1/rides/${r}/report`,p.token,{type:'other',note:'corto'})).status,400);
 assert.equal((await call(`/v1/rides/${r}/report`,p.token,{type:'other',extra:true})).status,400);
 assert.equal((await call(`/v1/rides/${r}/report`,'',{type:'other'})).status,401);
 ok('tipo inválido, texto muy corto, campos de más y sin sesión se rechazan');

 // 3. Solo el dueño del viaje
 assert.equal((await call(`/v1/rides/${r}/report`,p2.token,{type:'other'})).status,404);
 assert.equal((await call(`/v1/driver/rides/${r}/report`,d2.token,{type:'other'})).status,404);
 assert.equal((await call('/v1/rides/00000000-0000-4000-8000-000000000000/report',p.token,{type:'other'})).status,404);
 ok('otra persona no puede reportar un viaje ajeno ni uno inexistente');

 // 4. El conductor reporta, también con la cuenta suspendida
 const dr=await call(`/v1/driver/rides/${r}/report`,d.token,{type:'service',note:'El pasajero no respondía el teléfono.'});
 assert.equal(dr.status,201);
 const [dinc]=await sql`select reporter_mode,reporter_reference from operation_incidents where id=${dr.body.id}`;assert.equal(dinc!.reporter_mode,'driver');assert.equal(dinc!.reporter_reference,d.id);
 await sql`update driver_accounts set status='suspended' where id=${d.id}`;
 assert.equal((await call(`/v1/driver/rides/${r}/report`,d.token,{type:'other'})).status,201);
 ok('el conductor reporta y una cuenta suspendida también puede hacerlo');

 // 5. Límite por viaje y por persona
 for(let i=0;i<3;i++)assert.equal((await call(`/v1/rides/${r}/report`,p.token,{type:'technical'})).status,201);
 const over=await call(`/v1/rides/${r}/report`,p.token,{type:'technical'});
 assert.equal(over.status,429);assert.equal(over.body.error.code,'report_limit');
 ok('cinco reportes por viaje y persona; el sexto recibe 429');

 // 6. Operación los ve en la cola de incidentes
 const viewer=await operator('viewer');
 const queue=await call('/v1/ops/incidents?status=open&limit=100',viewer.token,undefined,'GET');
 assert.equal(queue.status,200);
 assert.ok(queue.body.items.some((i:any)=>i.id===bare.body.id&&i.reporter_mode==='rider'));
 ok('el incidente aparece en la cola de operación como reportado por el pasajero');

 // 7. Al eliminar la cuenta queda el incidente sin referencia a la persona
 assert.equal((await call('/v1/me',p.token,undefined,'DELETE')).status,200);
 const [kept]=await sql`select reporter_reference from operation_incidents where id=${bare.body.id}`;
 assert.ok(kept);assert.equal(kept!.reporter_reference,null);
 ok('al eliminar la cuenta del pasajero el incidente se conserva sin la referencia a su identidad');
}finally{
 await sql`delete from operation_incidents where ride_id=any(${rideIds}::uuid[])`;
 await cleanup();
}
console.log(`${n} grupos REPORTES OK; solo movi_test, fixtures propias eliminadas.`);
