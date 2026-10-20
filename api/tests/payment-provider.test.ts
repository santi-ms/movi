import test from 'node:test';
import assert from 'node:assert/strict';
import {providerPaymentSchema} from '../src/services/payment-provider.js';
import {calculateSettlement} from '../src/lib/settlement.js';
test('provider money and reversal settlement are conservative',()=>{
 const p={id:'qa',status:'approved',external_reference:'00000000-0000-4000-8000-000000000001',transaction_amount:12.34,currency_id:'ARS'};
 assert.equal(providerPaymentSchema.safeParse(p).success,true);
 for(const transaction_amount of [-1,NaN,Infinity,12.345])assert.equal(providerPaymentSchema.safeParse({...p,transaction_amount}).success,false);
 assert.equal(providerPaymentSchema.safeParse({...p,currency_id:'USD'}).success,false);
 for(const paymentStatus of ['pending','failed','refunded','charged_back']){
  const {snapshot}=calculateSettlement([{rideId:'qa',fareCents:120000,tipCents:10000,paidCents:0,paymentMethod:'mercadopago',paymentStatus,ruleId:'explicit',commissionBps:1000}]);
  assert.equal(snapshot.totals.mercadopagoCents,0);assert.equal(snapshot.totals.commissionCents,0);
 }
});
