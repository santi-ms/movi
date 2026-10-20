import test from 'node:test';
import assert from 'node:assert/strict';
import {ExpoPushProvider} from '../src/services/push.js';
test('Expo adapter: tickets require receipt, invalid token is terminal, transport failure retries',async()=>{
 let url='';const p=new ExpoPushProvider((async(input)=>{url=String(input);return Response.json(url.endsWith('getReceipts')?{data:{ticket:{status:'error',details:{error:'DeviceNotRegistered'}}}}:{data:{status:'ok',id:'ticket'}});}) as typeof fetch);
 assert.deepEqual(await p.send({deliveryId:'x',token:'mock',title:'MOVI',body:'Actualización',data:{rideId:'x',kind:'arrived',deliveryId:'x'}}),{ticketId:'ticket'});
 assert.equal(await p.receipt('ticket'),'invalid');assert.ok(url.endsWith('getReceipts'));
 const bad=new ExpoPushProvider((async()=>new Response('',{status:503})) as typeof fetch);assert.equal(await bad.receipt('ticket'),'retry');
});
