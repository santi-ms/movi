import test from 'node:test';import assert from 'node:assert/strict';
import {calculateSettlement,csvCell,type SettlementTrip} from '../src/lib/settlement.js';
const trip:SettlementTrip={rideId:'fixture',fareCents:101,tipCents:13,paidCents:114,paymentMethod:'cash',paymentStatus:'paid',ruleId:'explicit',commissionBps:275};
test('centavos, redondeo por viaje, propinas sin comisión, saldo cash/MP',()=>{
 const r=calculateSettlement([trip,{...trip,rideId:'mp',fareCents:10000,tipCents:1000,paidCents:11000,paymentMethod:'mercadopago'}]);
 assert.equal(r.snapshot.totals.commissionCents,278);assert.equal(r.snapshot.totals.balanceCents,10722);
 assert.equal(r.snapshot.items[0]!.commissionCents,3);assert.equal(r.snapshot.totals.tipCents,1013);
 assert.equal(calculateSettlement([{...trip,fareCents:1,paidCents:1,tipCents:0,commissionBps:5000}]).snapshot.totals.commissionCents,1);
});
test('sin regla se niega; no se cobra comisión por dinero pendiente ni por propina tardía sin confirmar',()=>{
 assert.throws(()=>calculateSettlement([{...trip,ruleId:null}]));assert.throws(()=>calculateSettlement([{...trip,paidCents:NaN}]));
 assert.equal(calculateSettlement([{...trip,paymentStatus:'pending'}]).snapshot.totals.commissionCents,0);
 assert.equal(calculateSettlement([{...trip,tipCents:10000,paidCents:101}]).snapshot.totals.commissionCents,3);
 assert.equal(calculateSettlement([trip]).checksum,calculateSettlement([trip]).checksum);
 assert.ok(csvCell('=HYPERLINK("evil")').startsWith('"\u0027='));
});
