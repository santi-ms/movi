import {env} from '../env.js';
import {db} from '../db.js';
import {sendTwilioMessage,smsConfigured} from './sms-adapter.js';
export const smsEnabled=()=>smsConfigured(env.twilio);
export async function sendOtpSms(phone:string,code:string,appName='MOVI',otpId?:string){
 try{const m=await sendTwilioMessage({...env.twilio,statusCallback:env.publicBaseUrl?env.publicBaseUrl+'/v1/webhooks/twilio/status':undefined},phone,code,appName);
 if(otpId)await db()`insert into sms_deliveries(otp_id,provider_sid,state) values(${otpId},${m.sid},${m.state}) on conflict(otp_id) do nothing`;
 return {provider:'twilio' as const,accepted:true as const};
 }catch(e){if(otpId)await db()`insert into sms_deliveries(otp_id,state) values(${otpId},'uncertain') on conflict(otp_id) do nothing`;throw e;}
}
