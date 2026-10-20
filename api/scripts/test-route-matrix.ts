import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sql,call,passenger,driver,ride,cleanup} from './lib/qa.js';
import {env} from '../src/env.js';
env.httpIpPerMinute=100000;env.httpTokenPerMinute=100000;env.httpOpsPerMinute=100000;
let checked=0,publicChecked=0;
try{
 const u=await passenger(),d=await driver(),outsider=await passenger(),otherDriver=await driver();const id=await ride(u.id,d.driverId,'accepted');
 const inventory=readFileSync('../docs/API-ROUTES.md','utf8');const routes=[...inventory.matchAll(/^\| (GET|POST|PUT|PATCH|DELETE) \| `([^`]+)`/gm)];
 for(const [,method,template] of routes){
  const isBridge=template==='/v1/driver/auth/from-passenger'||template==='/v1/auth/from-driver';
  const protectedRoute=isBridge||template!.startsWith('/v1/ops/')&&!template!.startsWith('/v1/ops/auth/')||template!.startsWith('/v1/me')||template!.startsWith('/v1/rides')||template!.startsWith('/v1/push/')||template!.startsWith('/v1/blocks')||template!.startsWith('/v1/driver/')&&!template!.startsWith('/v1/driver/auth/')||template!.endsWith('/logout');
  if(!protectedRoute){
   const path=template!.replace(/:[a-zA-Z]+/g,id);
   const r=await call(path,'',{},method);assert.ok(r.status<500||[501,503].includes(r.status),method+' '+template+' public hostile/empty body');publicChecked++;continue;
  }
  const path=template!.replace(/:kind\{home\\?\|work\}/,'home').replace(/:[a-zA-Z]+/g,id);
  const anonymous=await call(path,'',{},method);assert.equal(anonymous.status,401,method+' '+template+' without auth');
  const wrong=isBridge?(template!.includes('from-passenger')?d.token:u.token):template!.startsWith('/v1/driver/')?u.token:template!.startsWith('/v1/ops/')?u.token:d.token;
  assert.equal((await call(path,wrong,{},method)).status,401,method+' '+template+' wrong mode');checked++;
 }
 const passengerActions:[string,unknown,string][]=[['',undefined,'GET'],['/cancel',{},'POST'],['/rate',{rating:5,tip:0},'POST'],['/messages',undefined,'GET'],['/messages',{body:'QA'},'POST'],['/pay/mercadopago',{},'POST']];
 for(const [suffix,body,method] of passengerActions)assert.equal((await call('/v1/rides/'+id+suffix,outsider.token,body,method)).status,404,'passenger owner '+suffix);
 const driverActions:[string,unknown,string][]=[['',undefined,'GET'],['/arrive',{},'POST'],['/start',{pin:'1234'},'POST'],['/complete',{},'POST'],['/cash',{},'POST'],['/cancel',{},'POST'],['/messages',undefined,'GET'],['/messages',{body:'QA'},'POST']];
 for(const [suffix,body,method] of driverActions)assert.equal((await call('/v1/driver/rides/'+id+suffix,otherDriver.token,body,method)).status,404,'driver owner '+suffix);
 // State guard on own assigned ride: accepted cannot start/complete/charge or rate.
 assert.equal((await call('/v1/driver/rides/'+id+'/start',d.token,{pin:'1234'})).status,409);assert.equal((await call('/v1/driver/rides/'+id+'/complete',d.token)).status,409);assert.equal((await call('/v1/driver/rides/'+id+'/cash',d.token)).status,409);
 assert.equal((await call('/v1/rides/'+id+'/rate',u.token,{rating:5,tip:0})).status,409);
 console.log(`MATRIX PASS: ${checked} protected and ${publicChecked} public/signature routes, no-session and wrong-mode HTTP, 14 foreign-owner actions, four invalid-state actions. Public/signature/ops roles covered by dedicated suites.`);
}finally{await cleanup();}
