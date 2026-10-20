import {sha256} from './crypto.js';
import {conflict} from './errors.js';
export type SettlementTrip={rideId:string;fareCents:number;tipCents:number;paidCents:number;paymentMethod:string;paymentStatus:string;ruleId:string|null;commissionBps:number|null};
export function calculateSettlement(trips:SettlementTrip[]){
 let fare=0n,tip=0n,cash=0n,mp=0n,commission=0n;
 const items=trips.map(t=>{
  if(!t.ruleId||t.commissionBps===null)throw conflict('Falta una regla de comisión vigente.','commission_rule_required');
  for(const v of [t.fareCents,t.tipCents,t.paidCents,t.commissionBps])if(!Number.isSafeInteger(v)||v<0)throw conflict('Importe no conciliable.','invalid_money');
  if(t.commissionBps>10000)throw conflict('Comisión inválida.','invalid_money');
  const f=BigInt(t.fareCents),p=t.paymentStatus==='paid'?BigInt(t.paidCents):0n;
  if(p>f+BigInt(t.tipCents))throw conflict('El cobro excede el importe declarado.','reconciliation_required');
  const fee=((p<f?p:f)*BigInt(t.commissionBps)+5000n)/10000n;
  fare+=f;tip+=BigInt(t.tipCents);commission+=fee;if(t.paymentMethod==='cash')cash+=p;else mp+=p;
  return {...t,commissionCents:Number(fee)};
 });
 const safe=(n:bigint)=>{if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<BigInt(Number.MIN_SAFE_INTEGER))throw conflict('Importe demasiado grande.','invalid_money');return Number(n);};
 const totals={trips:items.length,fareCents:safe(fare),tipCents:safe(tip),cashCents:safe(cash),mercadopagoCents:safe(mp),commissionCents:safe(commission),balanceCents:safe(mp-commission)};
 const snapshot={version:1,currency:'ARS',items,totals};return {snapshot,checksum:sha256(JSON.stringify(snapshot))};
}
export function csvCell(value:unknown){const text=String(value??'');return '"'+(typeof value==='number'?text:text.replace(/^\s*[=+@\-]/,'\u0027$&')).replaceAll('"','""')+'"';}
