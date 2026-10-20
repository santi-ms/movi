import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {sql,api,call,passenger,driver,ride,operator,cleanup,owned} from './lib/qa.js';
import {env} from '../src/env.js';
let payment:any,checkoutCalls=0;const previous=globalThis.fetch;
env.mpAccessToken='synthetic-transport-only';env.mpWebhookSecret=randomUUID();
globalThis.fetch=async(input,init)=>{const url=String(input);if(url.startsWith('https://api.mercadopago.com/v1/payments/'))return Response.json(payment);
 if(url==='https://api.mercadopago.com/checkout/preferences'){checkoutCalls++;assert.ok(new Headers(init?.headers).get('X-Idempotency-Key'));return Response.json({id:randomUUID(),init_point:'https://sandbox.mercadopago.com.ar/mock'});}return previous(input,init);};
try{
 const a=await operator('admin'),v=await operator('viewer'),u=await passenger(),d=await driver();
 const rid=await ride(u.id,d.driverId,'completed',{fare:1200,tip:100,method:'mercadopago',completedAt:'2000-01-02T12:00:00Z'}),id='qa'+randomUUID().replaceAll('-','');
 const checkouts=await Promise.all(Array.from({length:6},()=>call(`/v1/rides/${rid}/pay/mercadopago`,u.token)));assert.equal(checkoutCalls,1);assert.equal(checkouts.filter(r=>r.status===200).length>=1,true);
 payment={id,status:'pending',external_reference:rid,transaction_amount:1300,currency_id:'ARS',date_last_updated:'2000-01-02T12:00:00Z'};
 async function hook(signed=true){const ts=String(Math.floor(Date.now()/1000)),requestId=randomUUID(),v1=createHmac('sha256',env.mpWebhookSecret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest('hex');const r=await api.request(`/v1/webhooks/mercadopago?data.id=${id}`,{method:'POST',headers:{'Content-Type':'application/json','x-request-id':requestId,...(signed?{'x-signature':`ts=${ts},v1=${v1}`}:{})},body:JSON.stringify({type:'payment',data:{id}})});return {status:r.status,body:await r.json() as any};}
 assert.equal((await hook(false)).status,401);payment.transaction_amount=1;assert.equal((await hook()).status,422);payment.transaction_amount=1300;payment.currency_id='USD';assert.equal((await hook()).status,422);payment.currency_id='ARS';assert.equal((await hook()).status,200);
 payment.status='rejected';payment.date_last_updated='2000-01-02T12:01:00Z';await hook();assert.equal((await sql`select payment_status from rides where id=${rid}`)[0]!.payment_status,'failed');
 payment.status='approved';payment.date_last_updated='2000-01-02T12:02:00Z';assert.ok((await Promise.all(Array.from({length:8},()=>hook()))).every(r=>r.status===200));
 assert.equal((await sql`select * from payment_receipts where ride_id=${rid}`).length,1);assert.equal((await sql`select * from payment_events where provider_id=${id} and status='approved'`).length,1);
 const rule=await call('/v1/ops/commission-rules',a.token,{effectiveAt:'1999-01-01T00:00:00Z',commissionBps:1000,reason:'QA comisión temporal explícita'});assert.equal(rule.status,201);
 const period=await call('/v1/ops/settlements',a.token,{driverId:d.driverId,startsAt:'2000-01-01T00:00:00Z',endsAt:'2000-01-04T00:00:00Z'});assert.equal(period.status,201);owned.periods.push(period.body.id);
 const close=await call(`/v1/ops/settlements/${period.body.id}/close`,a.token);assert.equal(close.status,200);const checksum=(await sql`select checksum from settlement_periods where id=${period.body.id}`)[0]!.checksum;
 payment.status='refunded';payment.date_last_updated='2000-01-03T00:00:00Z';assert.equal((await hook()).status,200);assert.equal((await sql`select payment_status,paid_amount from rides where id=${rid}`)[0]!.payment_status,'refunded');
 payment.status='approved';payment.date_last_updated='2000-01-02T12:02:00Z';await hook();assert.equal((await sql`select payment_status from rides where id=${rid}`)[0]!.payment_status,'refunded');
 payment.status='charged_back';payment.date_last_updated='2000-01-04T00:00:00Z';assert.equal((await hook()).status,200);
 assert.equal((await call('/v1/ops/payments/reconcile',v.token,{day:'2000-01-02',reason:'QA conciliación diaria'})).status,403);
 const first=await call('/v1/ops/payments/reconcile',a.token,{day:'2000-01-02',reason:'QA conciliación diaria'});assert.equal(first.status,200);assert.equal(first.body.newIssues,1);
 assert.equal((await call('/v1/ops/payments/reconcile',a.token,{day:'2000-01-02',reason:'QA conciliación diaria'})).body.newIssues,0);
 await sql`insert into payment_reconciliation(day,ride_id,issue) values('2000-01-02',${rid},'state_mismatch')`;
 const page=await call('/v1/ops/payments/reconciliation?day=2000-01-02&limit=1',a.token,undefined,'GET');assert.equal(page.status,200);assert.ok(page.body.nextCursor);
 const next=await call('/v1/ops/payments/reconciliation?day=2000-01-02&limit=1&cursor='+page.body.nextCursor,a.token,undefined,'GET');assert.notEqual(next.body.issues[0].id,page.body.issues[0].id);
 const earnings=await call('/v1/driver/earnings?date=2000-01-02',d.token,undefined,'GET');assert.equal(earnings.status,200);assert.equal(earnings.body.totals.reversed,1300);assert.equal(earnings.body.totals.outstanding,0);assert.equal(earnings.body.totals.collected,0);
 assert.equal((await sql`select checksum from settlement_periods where id=${period.body.id}`)[0]!.checksum,checksum);
 console.log('PAYMENTS PASS: checkout concurrency, signature, money/reference validation, pending/rejected/approved/refunded/chargeback, duplicates, ordering, frozen settlement and reconciliation');
}finally{globalThis.fetch=previous;await cleanup();}
