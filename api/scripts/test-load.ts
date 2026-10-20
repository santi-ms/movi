import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {sql,call,passenger,driver,ride,operator,cleanup,owned} from './lib/qa.js';
import {env} from '../src/env.js';
import {currentOrNewOffer} from '../src/services/dispatch.js';
// Dedicated workload limits in memory: test dispatch saturation separately from the verified HTTP quota.
env.httpIpPerMinute=100000;env.httpTokenPerMinute=100000;env.httpOpsPerMinute=100000;
const N=24,times:number[]=[],offerTimes:number[]=[],acceptTimes:number[]=[];const start=performance.now();
try{
 const drivers=await Promise.all(Array.from({length:N},()=>driver()));drivers.sort((a,b)=>a.driverId<b.driverId?-1:1);
 const users=await Promise.all(Array.from({length:N},()=>passenger()));
 const rides=await Promise.all(users.map(u=>ride(u.id)));const a=await operator('admin');
 await sql`update drivers set last_lat=-49,last_lng=-70,is_online=true,location_at=now(),app_seen_at=now() where id=any(${owned.drivers}::uuid[])`;
 await sql`update rides set origin_lat=-49,origin_lng=-70,dest_lat=-49.01,dest_lng=-70.01 where id=any(${rides}::uuid[])`;
 const matched=new Map<string,string>();let waves=0;
 while(matched.size<N&&waves<N){waves++;const offers=await Promise.all(drivers.filter(d=>!matched.has(d.driverId)).map(async d=>{const at=performance.now(),o=await currentOrNewOffer(d.driverId);const elapsed=performance.now()-at;times.push(elapsed);offerTimes.push(elapsed);return {d,o};}));for(const {d,o} of offers)if(o)matched.set(d.driverId,o.rideId);}
 assert.equal(matched.size,N);assert.equal(new Set(matched.values()).size,N);
 const accepted=await Promise.all(drivers.flatMap(d=>Array.from({length:3},async()=>{const at=performance.now(),r=await call(`/v1/driver/offers/${matched.get(d.driverId)}/accept`,d.token);const elapsed=performance.now()-at;times.push(elapsed);acceptTimes.push(elapsed);return r;})));
 assert.ok(accepted.every(r=>r.status===200));const rows=await sql`select driver_id,count(*)::int n from rides where id=any(${rides}::uuid[]) and status='accepted' group by driver_id`;assert.equal(rows.length,N);assert.ok(rows.every(r=>r.n===1));
 const chosen=drivers[0]!,rid=matched.get(chosen.driverId)!;
 assert.equal((await call(`/v1/ops/rides/${rid}/actions`,a.token,{action:'reassign',reason:'QA reasignación bajo carga'})).status,200);
 await sql`update drivers set location_at=now(),app_seen_at=now() where id=${chosen.driverId}`;
 const spare=await driver();await sql`update drivers set last_lat=-49,last_lng=-70,is_online=true,location_at=now(),app_seen_at=now() where id=${spare.driverId}`;
 const newOffer=await currentOrNewOffer(spare.driverId);assert.equal(newOffer?.rideId,rid);
 await sql`update rides set offer_expires_at=now()-interval '1 second' where id=${rid}`;
 assert.equal((await call(`/v1/driver/offers/${rid}/accept`,spare.token)).status,409);
 const duplicates=await sql`select driver_id from rides where id=any(${rides}::uuid[]) and status in ('accepted','arrived','in_progress') group by driver_id having count(*)>1`;assert.equal(duplicates.length,0);
 times.sort((a,b)=>a-b);acceptTimes.sort((a,b)=>a-b);offerTimes.sort((a,b)=>a-b);console.log('LOAD PASS '+JSON.stringify({drivers:N+1,requests:N,acceptCalls:N*3,waves,p50Ms:Math.round(times[Math.floor(times.length*.5)]!),p95Ms:Math.round(times[Math.floor(times.length*.95)]!),maxMs:Math.round(times.at(-1)!),acceptP95Ms:Math.round(acceptTimes[Math.floor(acceptTimes.length*.95)]!),offerP95Ms:Math.round(offerTimes[Math.floor(offerTimes.length*.95)]!),totalMs:Math.round(performance.now()-start),doubleAssignments:0,reassignAndExpiry:true,environment:'movi_test_mock_routes'}));
}finally{await cleanup();}
