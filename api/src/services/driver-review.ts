import {z} from 'zod';
import {db} from '../db.js';
import {conflict,notFound} from '../lib/errors.js';
import {opsAtomic,type Actor} from './operation-access.js';
export const decisionSchema=z.object({status:z.enum(['approved','rejected','suspended']),reasonCode:z.enum(['approved','documents_incomplete','identity_unverified','vehicle_ineligible','conduct','other']),text:z.string().trim().max(300).optional()}).strict()
 .refine(v=>v.reasonCode!=='other'||(v.text?.length??0)>=10,{message:'Otro requiere un motivo de al menos diez caracteres'})
 .refine(v=>v.reasonCode!=='approved'||v.status==='approved',{message:'El motivo approved requiere estado approved'});
export async function decideDriver(actor:Actor,id:string,body:z.infer<typeof decisionSchema>){
 const sql=db();const result=await opsAtomic(actor,[
  sql`select id from driver_accounts where id=${id} for update`,
  sql`with changed as(update driver_accounts a set status=${body.status},review_reason_code=${body.reasonCode},
    review_reason_text=${body.text??null},reviewed_at=now(),updated_at=now()
    where a.id=${id} and not a.is_review and a.driver_id is not null
      and (${body.status}='approved' or not exists(select 1 from rides where driver_id=a.driver_id and status in ('accepted','arrived','in_progress')))
    returning id,driver_id),offline as(update drivers set is_online=false,online_since=null where id in(select driver_id from changed) and ${body.status}<>'approved'),
   released as(update rides set offer_driver_id=null,offer_expires_at=null,updated_at=now() where offer_driver_id in(select driver_id from changed) and status='searching' and ${body.status}<>'approved')
   insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},${'driver.'+body.status},id,${body.reasonCode+': '+(body.text??'')} from changed returning id`
 ]);
 if(!result[3]?.length){const [a]=await sql`select driver_id,is_review from driver_accounts where id=${id}`;
  if(!a||a.is_review)throw notFound('Cuenta no encontrada');
  if(!a.driver_id)throw conflict('Faltan datos del conductor.','profile_required');
  throw conflict('Atendé el viaje activo antes de cambiar el estado.','driver_has_active_ride');}
}
