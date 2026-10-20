import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {ResilientJsonTransport} from '../src/lib/resilient-transport.js';
import {validTwilioCallback} from '../src/services/sms-delivery.js';
test('transport bounds hangs, retries, opens/recover circuit and caches only successful content',async()=>{
 let now=0,calls=0;const opts={timeoutMs:10,retries:1,cacheMs:30,failureThreshold:2,cooldownMs:100};
 const t=new ResilientJsonTransport((async()=>{calls++;return Response.json({n:1});}) as typeof fetch,opts,async()=>{},()=>now);
 assert.deepEqual(await t.json('https://mock.invalid'),{n:1});await t.json('https://mock.invalid');assert.equal(calls,1);now=31;await t.json('https://mock.invalid');assert.equal(calls,2);
 let fails=0;const bad=new ResilientJsonTransport((async()=>{fails++;return new Response('',{status:503});}) as typeof fetch,opts,async()=>{},()=>now);
 await assert.rejects(bad.json('https://mock.invalid'));assert.equal(fails,2);await assert.rejects(bad.json('https://mock.invalid'),/circuit_open/);assert.equal(fails,2);now+=101;await assert.rejects(bad.json('https://mock.invalid'));assert.equal(fails,3);
 const hung=new ResilientJsonTransport((async()=>new Promise(()=>{})) as typeof fetch,{...opts,retries:0});const start=Date.now();await assert.rejects(hung.json('https://mock.invalid'),/provider_timeout/);assert.ok(Date.now()-start<500);
});
test('Twilio callback signs canonical HTTPS URL plus all sorted fields; tampering fails',()=>{
 const url='https://example.invalid/v1/webhooks/twilio/status',fields={MessageSid:'SM'+'a'.repeat(32),MessageStatus:'delivered'},secret='synthetic';
 const signature=createHmac('sha1',secret).update(url+Object.keys(fields).sort().map(k=>k+fields[k as keyof typeof fields]).join('')).digest('base64');
 assert.equal(validTwilioCallback(url,fields,signature,secret),true);assert.equal(validTwilioCallback(url,{...fields,MessageStatus:'failed'},signature,secret),false);assert.equal(validTwilioCallback(url,fields,'bad',secret),false);
});
