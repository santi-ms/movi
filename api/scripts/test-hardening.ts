import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {sql,api,call,passenger,driver,operator,ride,cleanup,owned} from './lib/qa.js';
import {env} from '../src/env.js';
import {sha256} from '../src/lib/crypto.js';
let otpId='';
try{
 const u=await passenger(),other=await passenger(),d=await driver(),a=await operator('admin'),v=await operator('viewer');
 const live=await ride(u.id,d.driverId,'in_progress'),closed=await ride(u.id,d.driverId,'completed',{completedAt:'2000-01-02T12:00:00Z'}),held=await ride(u.id,d.driverId,'completed',{completedAt:'2000-01-03T12:00:00Z'});
 for(const id of [live,closed,held])await sql`insert into ride_messages(ride_id,sender,body,created_at) values(${id},'rider','QA retención',now()-interval '40 days')`;
 await sql`insert into data_holds(ride_id,reason) values(${held},'QA conservación temporal')`;
 const [o]=await sql`insert into otp_codes(phone,code_hash,expires_at,created_at) values('+5491100000038','synthetic',now()-interval '2 days',now()-interval '2 days') returning id`;otpId=String(o!.id);
 const token1=sha256(randomUUID()),token2=sha256(randomUUID());await sql`insert into sessions(user_id,token_hash,expires_at) values(${u.id},${token1},now()-interval '8 days'),(${other.id},${token2},now()-interval '8 days')`;
 const quoteOwner=await passenger(),trip={origin:{lat:-27.4862,lng:-55.1196,title:'QA'},destination:{lat:-27.4931,lng:-55.1247,title:'QA'}};
 const unused=await call('/v1/quotes',u.token,trip),used=await call('/v1/quotes',quoteOwner.token,trip);assert.equal(unused.status,200);assert.equal(used.status,200);
 const requested=await call('/v1/rides',quoteOwner.token,{quoteId:used.body.id,rideType:'auto',paymentMethod:'cash'});assert.equal(requested.status,201);owned.rides.push(requested.body.ride.id);
 await sql`update rides set status='completed',completed_at=now(),final_price=price_estimate where id=${requested.body.ride.id}`;
 await sql`update quotes set expires_at=now()-interval '2 days' where id=any(${[unused.body.id,used.body.id]}::uuid[])`;
 const preview=await call('/v1/ops/maintenance/retention',a.token,{reason:'QA purga en entorno aislado'});assert.equal(preview.status,200);assert.equal(preview.body.dryRun,true);assert.ok(preview.body.counts.otp>=1);assert.equal((await sql`select id from otp_codes where id=${otpId}`).length,1);
 assert.equal((await call('/v1/ops/maintenance/retention',v.token,{reason:'QA purga en entorno aislado'})).status,403);
 assert.equal((await call('/v1/ops/maintenance/retention',a.token,{dryRun:false,reason:'QA purga en entorno aislado'})).status,503);
 env.retentionEnabled=true;const purged=await call('/v1/ops/maintenance/retention',a.token,{dryRun:false,reason:'QA purga en entorno aislado'});assert.equal(purged.status,200);
 assert.equal((await sql`select id from otp_codes where id=${otpId}`).length,0);assert.equal((await sql`select id from sessions where token_hash=${token1}`).length,1);assert.equal((await sql`select id from sessions where token_hash=${token2}`).length,0);
 assert.equal((await sql`select id from quotes where id=${unused.body.id}`).length,0);assert.equal((await sql`select id from quotes where id=${used.body.id}`).length,1);
 assert.equal((await sql`select id from ride_messages where ride_id=${closed}`).length,0);assert.equal((await sql`select id from ride_messages where ride_id=${live}`).length,1);assert.equal((await sql`select id from ride_messages where ride_id=${held}`).length,1);
 assert.equal((await call('/v1/ops/maintenance/retention',a.token,{dryRun:false,reason:'QA purga repetida segura'})).body.counts.chat,0);env.retentionEnabled=false;
 const hostile=await api.request('/v1/auth/providers',{headers:{Origin:'https://evil.invalid'}});assert.equal(hostile.status,403);
 const huge=await api.request('/v1/auth/social',{method:'POST',body:'x'.repeat(32769)});assert.equal(huge.status,413);
 const headers=await api.request('/health');assert.equal(headers.headers.get('x-content-type-options'),'nosniff');assert.ok(headers.headers.get('x-request-id'));assert.equal(headers.headers.get('referrer-policy'),'no-referrer');
 for(const bad of [null,[],{},true,'<script>',{provider:'google',idToken:'\u0000'.repeat(100)},{provider:{$ne:null},idToken:'x'.repeat(200)}]){
  const r=await call('/v1/auth/social','',bad);assert.ok([400,401,501].includes(r.status));assert.ok(!JSON.stringify(r.body).includes('DATABASE_URL'));
 }
 const q=await passenger();env.httpTokenPerMinute=2;assert.equal((await call('/v1/me',q.token,undefined,'GET')).status,200);assert.equal((await call('/v1/me',q.token,undefined,'GET')).status,200);const capped=await call('/v1/me',q.token,undefined,'GET');assert.equal(capped.status,429);assert.equal(capped.headers.get('retry-after'),'60');env.httpTokenPerMinute=300;
 assert.equal((await call('/v1/ops/telemetry',a.token,undefined,'GET')).status,200);
 console.log('HARDENING PASS: dry/disabled/actual/idempotent retention, active sessions/chat and holds preserved, CORS, size, headers, bounded fuzz and distributed HTTP 429');
}finally{if(otpId)await sql`delete from otp_codes where id=${otpId}`;await cleanup();}
