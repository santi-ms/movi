import {createCipheriv,createDecipheriv,randomBytes,createHash,randomUUID} from 'node:crypto';
import {db} from '../db.js';
import {env} from '../env.js';
export type PushMessage={deliveryId:string;token:string;title:string;body:string;data:{rideId:string;kind:string;deliveryId:string}};
export type PushResult='ok'|'invalid'|'retry'|{ticketId:string};
export interface PushProvider {send(message:PushMessage):Promise<PushResult>;receipt?(ticketId:string):Promise<'ok'|'invalid'|'retry'>}
// Production adapter is intentionally not selected or scheduled by configuration yet.
export class ExpoPushProvider implements PushProvider{
 constructor(private readonly transport:typeof fetch){}
 async send(m:PushMessage){const r=await this.transport('https://exp.host/--/api/v2/push/send',{method:'POST',signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json'},body:JSON.stringify({to:m.token,title:m.title,body:m.body,data:m.data})});
  if(!r.ok)return 'retry' as const;const b=await r.json() as {data?:{id?:string;status?:string;details?:{error?:string}}};
  return b.data?.details?.error==='DeviceNotRegistered'?'invalid' as const:b.data?.status==='ok'&&b.data.id?{ticketId:b.data.id}:'retry' as const;}
 async receipt(ticketId:string){const r=await this.transport('https://exp.host/--/api/v2/push/getReceipts',{method:'POST',signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:[ticketId]})});if(!r.ok)return 'retry' as const;
  const b=await r.json() as {data?:Record<string,{status?:string;details?:{error?:string}}>},v=b.data?.[ticketId];return v?.details?.error==='DeviceNotRegistered'?'invalid' as const:v?.status==='ok'?'ok' as const:'retry' as const;}
}
const key=()=>createHash('sha256').update(env.secretKey).digest();
export function sealPush(token:string){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);const b=Buffer.concat([c.update(token,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b]).toString('base64');}
function openPush(cipher:string){const b=Buffer.from(cipher,'base64'),d=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString();}
export async function drainPush(provider:PushProvider,limit=50){
 const lease=randomUUID(),sql=db();const claimed=await sql`with due as(select id from push_outbox where (state='pending' and next_attempt_at<=clock_timestamp() or state='leased' and lease_until<clock_timestamp()) order by next_attempt_at,id limit ${Math.min(100,Math.max(1,limit))} for update skip locked)
 update push_outbox o set state='leased',lease_id=${lease},lease_until=clock_timestamp()+interval '30 seconds',attempts=attempts+1 from due where o.id=due.id returning o.id`;
 const counters={sent:0,expired:0,retry:0,invalid:0};
 for(const {id} of claimed){
  // A batch can take longer than its lease. Never send a later item after losing it.
  const renewed=await sql`update push_outbox set lease_until=clock_timestamp()+interval '30 seconds' where id=${id} and lease_id=${lease} and state='leased' and lease_until>clock_timestamp() returning id`;
  if(!renewed.length)continue;
  const [r]=await sql`select o.*,p.token_cipher,e.ride_id from push_outbox o join push_devices p on p.id=o.device_id join ride_events e on e.id=o.event_id join rides r on r.id=e.ride_id
   left join sessions s on s.id=p.session_id left join driver_sessions ds on ds.id=p.driver_session_id left join driver_accounts a on a.id=p.account_id
   where o.id=${id} and o.lease_id=${lease} and p.enabled
   and coalesce(s.expires_at,ds.expires_at)>clock_timestamp() and coalesce(s.revoked_at,ds.revoked_at) is null
   and o.expires_at>clock_timestamp() and (o.kind<>'offer' or(r.status='searching' and r.offer_driver_id=a.driver_id and r.offer_expires_at>clock_timestamp()))`;
  if(!r){await sql`update push_outbox set state='expired',lease_until=null where id=${id} and lease_id=${lease}`;counters.expired++;continue;}
  let result:PushResult='retry';try{result=await provider.send({deliveryId:String(id),token:openPush(String(r.token_cipher)),title:'MOVI',body:r.kind==='message'?'Tenés un mensaje nuevo.':r.kind==='offer'?'Hay un pedido disponible.':'Tu viaje tiene una actualización.',data:{rideId:String(r.ride_id),kind:String(r.kind),deliveryId:String(id)}});}catch{/* bounded retry; no tokens/errors logged */}
  if(typeof result==='object'){await sql`update push_outbox set state='accepted',ticket_id=${result.ticketId},next_attempt_at=clock_timestamp()+interval '15 minutes',lease_until=null where id=${id} and lease_id=${lease}`;continue;}
  if(result==='invalid'){await sql`update push_devices set enabled=false where id=${r.device_id}`;counters.invalid++;}
  const terminal=Number(r.attempts)>=6;
  await sql`update push_outbox set state=${result==='ok'?'sent':result==='invalid'||terminal?'failed':'pending'},next_attempt_at=clock_timestamp()+${Math.min(3600,2**Number(r.attempts)*5)}*interval '1 second',lease_until=null where id=${id} and lease_id=${lease}`;
  if(result==='ok')counters.sent++;else if(result==='retry')counters.retry++;
 }return counters;
}
/** Receipt checks do NOT resend. A receipt is provider acceptance, not proof of device delivery. */
export async function drainPushReceipts(provider:PushProvider){
 if(!provider.receipt)return {checked:0};const sql=db(),lease=randomUUID();
 const rows=await sql`with due as(select id from push_outbox where state='accepted' and next_attempt_at<=clock_timestamp() and (lease_until is null or lease_until<clock_timestamp()) order by next_attempt_at limit 100 for update skip locked)
 update push_outbox o set lease_id=${lease},lease_until=clock_timestamp()+interval '30 seconds',receipt_attempts=receipt_attempts+1 from due where o.id=due.id returning o.id,o.device_id,o.ticket_id,o.receipt_attempts`;
 for(const r of rows){let status:'ok'|'invalid'|'retry'='retry';try{status=await provider.receipt(String(r.ticket_id));}catch{}
  if(status==='invalid')await sql`update push_devices set enabled=false where id=${r.device_id}`;
  await sql`update push_outbox set state=${status==='ok'?'sent':status==='invalid'||Number(r.receipt_attempts)>=8?'failed':'accepted'},lease_until=null,next_attempt_at=clock_timestamp()+interval '15 minutes' where id=${r.id} and lease_id=${lease}`;
 }return {checked:rows.length};
}
