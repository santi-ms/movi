import {randomUUID} from 'node:crypto';
import {assertIntegrationTarget} from './integration-guard.js';
import target from '../../integration-target.json' with {type:'json'};
assertIntegrationTarget(process.env,[],target);
Object.assign(process.env,{SIMULATED_DRIVERS:'false',DRIVER_AUTO_APPROVE:'false',GOOGLE_MAPS_API_KEY:'',MP_ACCESS_TOKEN:'',TWILIO_ACCOUNT_SID:'',TWILIO_AUTH_TOKEN:''});
const {app}=await import('../../src/api.js');
const {db}=await import('../../src/db.js');
const {sha256,newSessionToken}=await import('../../src/lib/crypto.js');
export const sql=db(),api=app,fixture='QA_'+randomUUID().slice(0,12);
export const owned={users:[] as string[],accounts:[] as string[],drivers:[] as string[],ops:[] as string[],rides:[] as string[],periods:[] as string[]};
const realFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname==='router.project-osrm.org')return Response.json({routes:[{geometry:'??',distance:1000,duration:120}]});
 if(url.hostname.endsWith('.neon.tech')||url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('External provider forbidden in QA');
};
export async function call(path:string,token='',body?:unknown,method='POST',headers:Record<string,string>={}){
 const r=await app.request(path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...headers},body:method==='GET'||method==='HEAD'?undefined:JSON.stringify(body??{})});
 return {status:r.status,body:r.headers.get('content-type')?.includes('application/json')?await r.json() as any:await r.text(),headers:r.headers};
}
export async function operator(role:'viewer'|'reviewer'|'admin'){
 const [a]=await sql`insert into operation_accounts(label,role) values(${fixture},${role}) returning id`;const id=a!.id as string;owned.ops.push(id);
 const token=newSessionToken();const [s]=await sql`insert into operation_sessions(account_id,token_hash,expires_at) values(${id},${sha256(token)},now()+interval '1 hour') returning id`;
 return {id,token,sessionId:s!.id as string,role};
}
export async function passenger(){const [a]=await sql`insert into users(first_name) values(${fixture}) returning id`;const id=a!.id as string;owned.users.push(id);const token=newSessionToken();
 await sql`insert into sessions(user_id,token_hash,expires_at) values(${id},${sha256(token)},now()+interval '1 hour')`;return {id,token};}
export async function driver(status='approved'){
 const [d]=await sql`insert into drivers(city_id,first_name,last_name,phone,ride_type,vehicle_make,vehicle_model,vehicle_color,plate,is_simulated)
 values('obera',${fixture},'Synthetic','+5491100000035','auto','QA','QA','Negro','ZZ 999 ZZ',false) returning id`;
 const did=d!.id as string;owned.drivers.push(did);const [a]=await sql`insert into driver_accounts(driver_id,status) values(${did},${status}) returning id`;
 const id=a!.id as string;owned.accounts.push(id);const token=newSessionToken();await sql`insert into driver_sessions(account_id,token_hash,expires_at) values(${id},${sha256(token)},now()+interval '1 hour')`;
 return {id,driverId:did,token};
}
export async function ride(userId:string,driverId:string|null=null,status='searching',extra:{fare?:number;tip?:number;paid?:number;method?:string;completedAt?:string}={}){
 const [r]=await sql`insert into rides(rider_id,driver_id,city_id,ride_type,status,dispatch_mode,origin_lat,origin_lng,origin_title,dest_lat,dest_lng,dest_title,distance_m,duration_s,route_polyline,price_estimate,payment_method,pin_code,
   tip,paid_amount,payment_status,final_price,completed_at,accepted_at,arrived_at,started_at)
 values(${userId},${driverId}::uuid,'obera','auto',${status}::ride_status,'real',-27.4862,-55.1196,'QA origen',-27.4931,-55.1247,'QA destino',1100,240,'??',${extra.fare??1200},${extra.method??'cash'},'1234',
   ${extra.tip??0},${extra.paid??null},${extra.paid!==undefined?'paid':'pending'},${status==='completed'?(extra.fare??1200):null},${extra.completedAt??null}::timestamptz,
   case when ${['accepted','arrived','in_progress','completed'].includes(status)} then now()-interval '10 minutes' end,
   case when ${['arrived','in_progress','completed'].includes(status)} then now()-interval '8 minutes' end,
   case when ${['in_progress','completed'].includes(status)} then now()-interval '5 minutes' end) returning id`;
 const id=r!.id as string;owned.rides.push(id);return id;
}
export async function cleanup(){
 await sql.transaction(q=>[
  q`delete from settlement_adjustments where period_id in(select id from settlement_periods where driver_id=any(${owned.drivers}::uuid[]) or id=any(${owned.periods}::uuid[]))`,
  q`delete from settlement_periods where driver_id=any(${owned.drivers}::uuid[]) or id=any(${owned.periods}::uuid[])`,
  q`delete from commission_rules where created_by=any(${owned.ops}::uuid[])`,
  q`delete from operation_incidents where reporter_id=any(${owned.ops}::uuid[])`,
  q`delete from operation_audit where actor_id=any(${owned.ops}::uuid[])`,
  q`delete from operation_accounts where id=any(${owned.ops}::uuid[])`,
  q`delete from rides where id=any(${owned.rides}::uuid[]) or rider_id=any(${owned.users}::uuid[]) or driver_id=any(${owned.drivers}::uuid[])`,
  q`delete from quotes where user_id=any(${owned.users}::uuid[])`,
  q`delete from auth_identities where user_id=any(${owned.users}::uuid[]) or driver_account_id=any(${owned.accounts}::uuid[])`,
  q`delete from driver_accounts where id=any(${owned.accounts}::uuid[])`,
  q`delete from drivers where id=any(${owned.drivers}::uuid[])`,
  q`delete from users where id=any(${owned.users}::uuid[])`,
  q`delete from auth_identities where user_id is null and driver_account_id is null and subject ~ '^QA_[0-9a-f]{8}-[0-9a-f]{3}$' and created_at>now()-interval '1 day'`,
 ]);globalThis.fetch=realFetch;
}
