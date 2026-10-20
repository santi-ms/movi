import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {sql,api,passenger,cleanup,fixture} from './lib/qa.js';
import {consumeLimits,privateScope} from '../src/services/usage.js';
import {computeRoute} from '../src/services/routing.js';
import {details} from '../src/services/places.js';
import {pollSmsDeliveries} from '../src/services/sms-delivery.js';
import {env} from '../src/env.js';
const keys=[privateScope('qa-quota',fixture),privateScope('qa-quota-second',fixture)];let otpId='';
try{
 const rule={key:keys[0]!,seconds:3600,maximum:3};const burst=await Promise.allSettled(Array.from({length:12},()=>consumeLimits([rule])));assert.equal(burst.filter(r=>r.status==='fulfilled').length,3);
 await assert.rejects(consumeLimits([{key:keys[1]!,seconds:60,maximum:10},rule]));assert.equal((await sql`select * from usage_limits where scope=${keys[1]+':60'}`).length,0);
 const from={lat:-27.4862,lng:-55.1196},to={lat:-27.4931,lng:-55.1247};assert.equal((await computeRoute(from,to)).source,'osrm');assert.equal((await computeRoute(from,to)).source,'osrm');
 assert.equal(await details('osm:NaN,999,bad'),null);assert.equal(await details('osm:1,1,%zz'),null);
 const sid='SM'+randomUUID().replaceAll('-','');const [otp]=await sql`insert into otp_codes(phone,code_hash,expires_at) values('+5491100000038','synthetic',now()+interval '5 minutes') returning id`;otpId=String(otp!.id);
 await sql`insert into sms_deliveries(otp_id,provider_sid,state,next_poll_at) values(${otpId},${sid},'queued',now())`;
 let calls=0;const provider={status:async()=>{calls++;return 'sent';}};await Promise.all([pollSmsDeliveries(provider),pollSmsDeliveries(provider)]);assert.equal(calls,1);
 env.twilio.authToken=randomUUID();env.publicBaseUrl='https://example.invalid';const fields={MessageSid:sid,MessageStatus:'delivered'},url=env.publicBaseUrl+'/v1/webhooks/twilio/status',signature=createHmac('sha1',env.twilio.authToken).update(url+Object.keys(fields).sort().map(k=>k+fields[k as keyof typeof fields]).join('')).digest('base64');
 const invoke=(sig:string)=>api.request('/v1/webhooks/twilio/status',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','x-twilio-signature':sig},body:new URLSearchParams(fields)});
 assert.equal((await invoke('bad')).status,401);assert.equal((await invoke(signature)).status,200);assert.equal((await invoke(signature)).status,200);assert.equal((await sql`select state from sms_deliveries where otp_id=${otpId}`)[0]!.state,'delivered');
 console.log('PROVIDERS PASS: atomic hourly quota, all-or-nothing limits, route cache/fallback, hostile places, concurrent delivery polling and signed idempotent callback');
}finally{if(otpId)await sql`delete from otp_codes where id=${otpId}`;await sql`delete from usage_limits where scope like ${keys[0]+':%'} or scope like ${keys[1]+':%'}`;await cleanup();}
