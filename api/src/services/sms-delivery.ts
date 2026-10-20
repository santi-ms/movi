import {createHmac,timingSafeEqual} from 'node:crypto';
import {db} from '../db.js';
import {env} from '../env.js';
export function validTwilioCallback(url:string,fields:Record<string,string>,signature:string,secret:string){if(!secret||!/^[A-Za-z0-9+/]{27}=$/.test(signature))return false;
 const material=url+Object.keys(fields).sort().map(k=>k+fields[k]).join('');return timingSafeEqual(createHmac('sha1',secret).update(material).digest(),Buffer.from(signature,'base64'));}
export const deliveryStates=['accepted','queued','sending','sent','delivered','undelivered','failed'] as const;
export async function updateSmsDelivery(sid:string,state:string){if(!deliveryStates.includes(state as any)||!/^SM[0-9a-f]{32}$/i.test(sid))return;
 const rank=deliveryStates.indexOf(state as any);await db()`update sms_deliveries set state=${state},updated_at=now() where provider_sid=${sid} and state not in ('delivered','undelivered','failed') and array_position(${[...deliveryStates]}::text[],state)<=${rank+1}`;}
export interface SmsStatusProvider{status(sid:string):Promise<string>}
export class TwilioStatusProvider implements SmsStatusProvider{
 constructor(private readonly transport:typeof fetch){}
 async status(sid:string){if(!/^SM[0-9a-f]{32}$/i.test(sid))throw Error('invalid_sid');const r=await this.transport(`https://api.twilio.com/2010-04-01/Accounts/${env.twilio.accountSid}/Messages/${sid}.json`,{signal:AbortSignal.timeout(5000),headers:{Authorization:'Basic '+Buffer.from(env.twilio.accountSid+':'+env.twilio.authToken).toString('base64')}});if(!r.ok)throw Error('status_unavailable');return (await r.json() as {status:string}).status;}
}
/** Polls retry; sending never retries an ambiguous POST. Workers are not scheduled automatically. */
export async function pollSmsDeliveries(provider:SmsStatusProvider){const sql=db();const rows=await sql`with due as(select id from sms_deliveries where state in ('accepted','queued','sending','sent') and provider_sid is not null and next_poll_at<=clock_timestamp() and poll_attempts<8 order by next_poll_at limit 50 for update skip locked)
 update sms_deliveries s set poll_attempts=poll_attempts+1,next_poll_at=clock_timestamp()+least(3600,power(2,poll_attempts+1)*30)*interval '1 second' from due where s.id=due.id returning s.provider_sid`;
 for(const r of rows)try{await updateSmsDelivery(String(r.provider_sid),await provider.status(String(r.provider_sid)));}catch{/* status remains unknown, no body/token/phone log */}return {checked:rows.length};}
