import assert from 'node:assert/strict';
import {sql,call,operator,passenger,cleanup,owned} from './lib/qa.js';
try{
 const a=await operator('admin'),v=await operator('viewer'),u=await passenger();
 const initial=await sql`select count(*)::int n from ride_types rt join tariff_versions tv on tv.city_id=rt.city_id and tv.ride_type=rt.id where tv.effective_at='1970-01-01Z' and (rt.base_fare,rt.per_km,rt.per_min,rt.min_fare,rt.booking_fee)=(tv.base_fare,tv.per_km,tv.per_min,tv.min_fare,tv.booking_fee)`;
 assert.equal(initial[0]!.n,36);
 const future=new Date(Date.now()+86400000).toISOString(),body={cityId:'obera',rideType:'auto',effectiveAt:future,reason:'QA tarifa sin cambiar precio',baseFare:1800,perKm:950,perMin:120,minFare:3500,bookingFee:250};
 assert.equal((await call('/v1/ops/tariffs',v.token,body)).status,403);
 assert.equal((await call('/v1/ops/tariffs',a.token,{...body,cancellation:{feeCents:1,graceSeconds:0}})).status,400);
 const versions=await Promise.all([call('/v1/ops/tariffs',a.token,body),call('/v1/ops/tariffs',a.token,body)]);assert.deepEqual(versions.map(r=>r.status).sort(),[201,409]);
 const point={lat:-27.4862,lng:-55.1196,title:'QA'},dest={lat:-27.4931,lng:-55.1247,title:'QA'};
 const quote=await call('/v1/quotes',u.token,{origin:point,destination:dest});assert.equal(quote.status,200);
 const chosen=quote.body.tariffVersions.auto;const [tv]=await sql`select * from tariff_versions where id=${chosen}`;assert.equal(new Date(tv!.effective_at as string).getUTCFullYear(),1970);
 const request=await call('/v1/rides',u.token,{quoteId:quote.body.id,rideType:'auto',paymentMethod:'cash'});assert.equal(request.status,201);owned.rides.push(request.body.ride.id);
 const [r]=await sql`select tariff_snapshot from rides where id=${request.body.ride.id}`;assert.equal((r!.tariff_snapshot as any).versionId,chosen);
 await assert.rejects(sql`update rides set tariff_snapshot='{}' where id=${request.body.ride.id}`);
 await assert.rejects(sql`update tariff_versions set base_fare=0 where id=${chosen}`);
 const boundary=await sql`select id from tariff_versions where city_id='obera' and ride_type='auto' and effective_at<=${future}::timestamptz order by effective_at desc limit 1`;assert.equal(boundary[0]!.id,versions.find(r=>r.status===201)!.body.id);
 for(let i=1;i<=3;i++)assert.equal((await call('/v1/ops/coverage',a.token,{cityId:'obera',effectiveAt:new Date(Date.now()+i*86400000).toISOString(),lat:-27.4871,lng:-55.1199,radiusKm:10,enabled:true,reason:'QA versiones futuras de cobertura'})).status,201);
 const seen=new Set<string>();let cursor:string|null=null;
 do{const page=await call('/v1/ops/coverage?cityId=obera&limit=1'+(cursor?'&cursor='+cursor:''),a.token,undefined,'GET');assert.equal(page.status,200);for(const row of page.body.versions){assert.ok(!seen.has(row.id));seen.add(row.id);}cursor=page.body.nextCursor;}while(cursor);
 assert.ok(seen.size>=4);assert.equal((await call('/v1/ops/coverage?cityId=obera&cursor=bad',a.token,undefined,'GET')).status,400);
 console.log('TARIFF PASS: 36 preserved seeds, roles, cancellation, concurrency, effective boundary, immutable ride snapshot');
}finally{await sql`delete from tariff_versions where created_by=any(${owned.ops}::uuid[])`;await sql`delete from coverage_versions where created_by=any(${owned.ops}::uuid[])`;await cleanup();}
