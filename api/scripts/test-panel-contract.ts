import assert from 'node:assert/strict';
import {sql,call,operator,driver,cleanup,owned,fixture} from './lib/qa.js';
try{
 const a=await operator('admin'),v=await operator('viewer'),d=await driver('pending');
 const [incomplete]=await sql`insert into driver_accounts(status) values('pending') returning id`;owned.accounts.push(String(incomplete!.id));
 const list=await call('/v1/ops/drivers?q='+fixture,a.token,undefined,'GET');assert.equal(list.status,200);const item=list.body.accounts.find((r:any)=>r.id===d.id);assert.equal(item.driver_id,d.driverId);assert.notEqual(item.driver_id,item.id);
 const detail=await call('/v1/ops/drivers/'+d.id,v.token,undefined,'GET');assert.equal(detail.status,200);assert.equal(detail.body.account.driver_id,d.driverId);assert.match(detail.body.account.contact_phone,/^••••/);
 assert.equal((await call('/v1/ops/drivers/'+incomplete!.id,a.token,undefined,'GET')).body.account.driver_id,null);
 const decision='/v1/ops/drivers/'+d.id+'/decision';assert.equal((await call(decision,v.token,{status:'approved',reasonCode:'approved'})).status,403);
 assert.equal((await call(decision,a.token,{status:'rejected',reasonCode:'approved'})).status,400);
 assert.equal((await call(decision,a.token,{status:'approved',reasonCode:'approved'})).status,200);
 assert.equal((await call('/v1/driver/me',d.token,undefined,'GET')).body.account.reviewDecision.code,'approved');
 assert.equal((await call(decision,a.token,{status:'approved',reasonCode:'other',text:'Compatibilidad del panel anterior'})).status,200);
 const period=await call('/v1/ops/settlements',a.token,{driverId:item.driver_id,startsAt:'2001-01-01T03:00:00Z',endsAt:'2001-01-08T03:00:00Z'});assert.equal(period.status,201);owned.periods.push(period.body.id);
 const periods=await call('/v1/ops/settlements?driverId='+item.driver_id,a.token,undefined,'GET');assert.equal(periods.status,200);assert.equal(periods.body.items[0].driver_id,d.driverId);
 console.log('PANEL CONTRACT PASS: account/driver identifiers distinct, incomplete nullable, detail privacy, approval code compatible, settlement uses driver_id from listing');
}finally{await cleanup();}
