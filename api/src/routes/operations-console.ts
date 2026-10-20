import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {env} from '../env.js';
import {parse,notFound,conflict} from '../lib/errors.js';
import {historyCursor,parseHistoryCursor} from '../lib/history-cursor.js';
import {maskPhone,opsAtomic,audit,requireOps,type OpsEnv} from '../services/operation-access.js';
import {decisionSchema,decideDriver} from '../services/driver-review.js';
export const operationsConsole=new Hono<OpsEnv>();
const uuid=(v:string)=>parse(z.uuid(),v);
const reason=z.string().trim().min(10).max(300);
const listSchema=z.object({limit:z.coerce.number().int().min(1).max(100).default(30),cursor:z.string().max(240).optional(),from:z.iso.date().optional(),to:z.iso.date().optional()});
function page(rows:Record<string,unknown>[],limit:number){const items=rows.slice(0,limit);const last=items.at(-1);return {items:items.map(({cursor_at,...r})=>r),nextCursor:rows.length>limit&&last?historyCursor(last.cursor_at as string,last.id as string):null};}
operationsConsole.get('/drivers',async c=>{
 const p=parse(listSchema.extend({status:z.enum(['pending','approved','rejected','suspended']).optional(),q:z.string().trim().max(80).optional()}),c.req.query());
 const after=parseHistoryCursor(p.cursor),pattern=p.q?'%'+p.q.replace(/[\\%_]/g,'\\$&')+'%':null;
 const rows=await db()`select a.id,a.driver_id,a.status,a.created_at,a.created_at::text as cursor_at,a.review_reason_code,a.review_reason_text,a.reviewed_at,
   d.first_name,d.last_name,d.ride_type,d.vehicle_make,d.vehicle_model,d.vehicle_color,d.plate,d.phone as contact_phone,
   (a.phone is not null) as contact_phone_verified,
   array(select distinct provider from auth_identities where driver_account_id=a.id) as providers,
   (a.phone is not null) as sms_login,(select max(last_seen_at) from driver_sessions where account_id=a.id) as last_active_at
   from driver_accounts a left join drivers d on d.id=a.driver_id where not a.is_review
   and (${p.status??null}::text is null or a.status=${p.status??null})
   and (${pattern}::text is null or concat_ws(' ',d.first_name,d.last_name,d.plate) ilike ${pattern})
   and (${p.from??null}::date is null or a.created_at>=${p.from??null}::date::timestamp at time zone 'America/Argentina/Buenos_Aires')
   and (${p.to??null}::date is null or a.created_at<(${p.to??null}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
   and (${after.at}::timestamptz is null or (a.created_at,a.id)>(${after.at}::timestamptz,${after.id}::uuid))
   order by a.created_at,a.id limit ${p.limit+1}`;
 const paged=page(rows,p.limit);paged.items=paged.items.map(r=>({...r,contact_phone:c.get('actor').role==='viewer'?maskPhone(r.contact_phone):r.contact_phone}));
 return c.json({accounts:paged.items,nextCursor:paged.nextCursor});
});
operationsConsole.get('/drivers/:id',async c=>{
 const id=uuid(c.req.param('id'));const [r]=await db()`select a.id,a.driver_id,a.status,a.created_at,a.review_reason_code,a.review_reason_text,a.reviewed_at,
 d.first_name,d.last_name,d.ride_type,d.vehicle_make,d.vehicle_model,d.vehicle_color,d.plate,d.phone as contact_phone,
 (a.phone is not null) as contact_phone_verified,array(select distinct provider from auth_identities where driver_account_id=a.id) as providers,
 (a.phone is not null) as sms_login,(select max(last_seen_at) from driver_sessions where account_id=a.id) as last_active_at
 from driver_accounts a left join drivers d on d.id=a.driver_id where a.id=${id} and not a.is_review`;
 if(!r)throw notFound('Cuenta no encontrada');return c.json({account:{...r,contact_phone:c.get('actor').role==='viewer'?maskPhone(r.contact_phone):r.contact_phone}});
});
operationsConsole.post('/drivers/:id/decision',async c=>{await decideDriver(c.get('actor'),uuid(c.req.param('id')),parse(decisionSchema,await c.req.json()));return c.json({ok:true});});
operationsConsole.get('/audit',async c=>{
 requireOps(c.get('actor'),['admin']);const p=parse(listSchema,c.req.query()),after=parseHistoryCursor(p.cursor);
 const rows=await db()`select id,actor_id,action,target_id,reason,created_at,created_at::text as cursor_at from operation_audit
   where (${after.at}::timestamptz is null or (created_at,id)<(${after.at}::timestamptz,${after.id}::uuid)) order by created_at desc,id desc limit ${p.limit+1}`;
 const paged=page(rows,p.limit);return c.json({events:paged.items,nextCursor:paged.nextCursor});
});
operationsConsole.get('/rides',async c=>{
 const p=parse(listSchema.extend({id:z.uuid().optional(),status:z.enum(['searching','accepted','arrived','in_progress','completed','canceled','no_drivers']).optional(),driverId:z.uuid().optional(),riderId:z.uuid().optional()}),c.req.query());
 const a=parseHistoryCursor(p.cursor);
 const rows=await db()`select r.id,r.status,r.driver_id,r.rider_id,r.requested_at,r.requested_at::text as cursor_at,
   r.payment_method,r.payment_status,r.price_estimate,r.final_price,r.tip,
   case when u.phone is not null then '••••'||right(u.phone,4) end as rider_phone,
   case when d.phone is not null then '••••'||right(d.phone,4) end as driver_phone
   from rides r left join users u on u.id=r.rider_id left join drivers d on d.id=r.driver_id
   where (${p.id??null}::uuid is null or r.id=${p.id??null}::uuid)
    and (${p.status??null}::text is null or r.status::text=${p.status??null})
    and (${p.driverId??null}::uuid is null or r.driver_id=${p.driverId??null}::uuid)
    and (${p.riderId??null}::uuid is null or r.rider_id=${p.riderId??null}::uuid)
    and (${p.from??null}::date is null or r.requested_at>=${p.from??null}::date::timestamp at time zone 'America/Argentina/Buenos_Aires')
    and (${p.to??null}::date is null or r.requested_at<(${p.to??null}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
    and (${a.at}::timestamptz is null or (r.requested_at,r.id)<(${a.at}::timestamptz,${a.id}::uuid))
   order by r.requested_at desc,r.id desc limit ${p.limit+1}`;
 return c.json(page(rows,p.limit));
});
operationsConsole.get('/rides/:id/events',async c=>{
 const id=uuid(c.req.param('id')),p=parse(listSchema,c.req.query()),a=parseHistoryCursor(p.cursor);
 if(!(await db()`select id from rides where id=${id}`).length)throw notFound('Viaje no encontrado');
 return c.json(page(await db()`select id,kind,data,actor_id,created_at,created_at::text as cursor_at from ride_events where ride_id=${id}
   and (${a.at}::timestamptz is null or (created_at,id)>(${a.at}::timestamptz,${a.id}::uuid)) order by created_at,id limit ${p.limit+1}`,p.limit));
});
operationsConsole.post('/rides/:id/contacts',async c=>{
 const actor=c.get('actor');requireOps(actor,['admin']);const id=uuid(c.req.param('id')),b=parse(z.object({reason}),await c.req.json());
 const results=await opsAtomic(actor,[db()`insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'ride.contacts_revealed',id,${b.reason} from rides where id=${id} returning id`,db()`select u.phone as rider_phone,d.phone as driver_phone from rides r left join users u on u.id=r.rider_id left join drivers d on d.id=r.driver_id where r.id=${id}`],['admin']);
 const row=results[3]?.[0];if(!row)throw notFound('Viaje no encontrado');c.header('Cache-Control','no-store');return c.json(row);
});
operationsConsole.post('/rides/:id/actions',async c=>{
 const actor=c.get('actor'),id=uuid(c.req.param('id')),b=parse(z.object({action:z.enum(['cancel','reassign','resolve']),reason}),await c.req.json());
 const sql=db();const result=await opsAtomic(actor,[sql`select id from rides where id=${id} for update`,
  sql`with eligible as(select * from rides where id=${id} and ((${b.action}='resolve' and support_resolved_at is null) or (${b.action}<>'resolve' and (status in ('searching','accepted','arrived') or (${b.action}='cancel' and ${env.opsAllowInProgressCancel} and status='in_progress'))))),
  changed as(update rides r set
   status=case when ${b.action}='cancel' then 'canceled'::ride_status when ${b.action}='reassign' then 'searching'::ride_status else r.status end,
   driver_id=case when ${b.action}='reassign' then null else r.driver_id end,
   offer_driver_id=case when ${b.action}<>'resolve' then null else r.offer_driver_id end,
   offer_expires_at=case when ${b.action}<>'resolve' then null else r.offer_expires_at end,
   accepted_at=case when ${b.action}='reassign' then null else r.accepted_at end,
   arrived_at=case when ${b.action}='reassign' then null else r.arrived_at end,
   dispatch_requested_at=case when ${b.action}='reassign' then now() else r.dispatch_requested_at end,
   support_resolved_at=case when ${b.action}='resolve' then now() else r.support_resolved_at end,
   canceled_at=case when ${b.action}='cancel' then now() else r.canceled_at end,
   canceled_by=case when ${b.action}='cancel' then 'system' else r.canceled_by end,
   cancel_reason=case when ${b.action}='cancel' then ${b.reason} else r.cancel_reason end,updated_at=now()
   from eligible e where r.id=e.id returning r.id),offers as(update ride_offers set status='rejected',responded_at=now() where ride_id in(select id from changed) and status='offered' and ${b.action}<>'resolve'),
   event as(insert into ride_events(ride_id,kind,data,actor_id) select id,${'support.'+b.action},'{}',${actor.id} from changed)
   insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},${'ride.'+b.action},id,${b.reason} from changed returning id`
 ]);
 if(!result[3]?.length){if(!result[2]?.length)throw notFound('Viaje no encontrado');if(b.action==='resolve')return c.json({ok:true,alreadyResolved:true});throw conflict('El viaje empezó o ya terminó; no se modifica desde soporte.','support_action_unavailable');}
 return c.json({ok:true});
});
operationsConsole.get('/incidents',async c=>{
 const p=parse(listSchema.extend({status:z.enum(['open','investigating','resolved']).optional(),severity:z.enum(['low','medium','high','critical']).optional()}),c.req.query()),a=parseHistoryCursor(p.cursor);
 return c.json(page(await db()`select *,created_at::text as cursor_at from operation_incidents where (${p.status??null}::text is null or status=${p.status??null})
  and (${p.severity??null}::text is null or severity=${p.severity??null}) and (${a.at}::timestamptz is null or (created_at,id)>(${a.at}::timestamptz,${a.id}::uuid)) order by created_at,id limit ${p.limit+1}`,p.limit));
});
operationsConsole.post('/incidents',async c=>{
 const b=parse(z.object({rideId:z.uuid().optional(),type:z.enum(['safety','payment','service','technical','other']),severity:z.enum(['low','medium','high','critical']),note:z.string().trim().min(10).max(2000),reporterMode:z.enum(['operator','rider','driver']).default('operator'),reporterReference:z.uuid().optional()}).strict(),await c.req.json()),actor=c.get('actor'),sql=db();
 if(b.rideId&&!(await sql`select id from rides where id=${b.rideId}`).length)throw notFound('Viaje no encontrado');
 const result=await opsAtomic(actor,[sql`with made as(insert into operation_incidents(ride_id,reporter_id,reporter_mode,reporter_reference,type,severity) values(${b.rideId??null}::uuid,${actor.id},${b.reporterMode},${b.reporterReference??null}::uuid,${b.type},${b.severity}) returning id),
   note as(insert into operation_incident_notes(incident_id,actor_id,body) select id,${actor.id},${b.note} from made),
   audited as(insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'incident.created',id,${b.type} from made) select id from made`]);
 return c.json(result[2]![0],201);
});
operationsConsole.patch('/incidents/:id',async c=>{
 const id=uuid(c.req.param('id')),b=parse(z.object({status:z.enum(['open','investigating','resolved']),assigneeId:z.uuid().nullable().optional(),reason}),await c.req.json()),actor=c.get('actor'),sql=db();
 if(b.assigneeId&&!(await sql`select id from operation_accounts where id=${b.assigneeId} and disabled_at is null`).length)throw notFound('Operador no disponible');
 const r=await opsAtomic(actor,[sql`with changed as(update operation_incidents set status=${b.status},assignee_id=${b.assigneeId??null},updated_at=now() where id=${id} returning id)
  insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'incident.updated',id,${b.reason} from changed returning id`]);if(!r[2]?.length)throw notFound('Incidente no encontrado');return c.json({ok:true});
});
operationsConsole.post('/incidents/:id/notes',async c=>{
 const id=uuid(c.req.param('id')),b=parse(z.object({body:z.string().trim().min(10).max(2000)}),await c.req.json()),actor=c.get('actor'),sql=db();
 const r=await opsAtomic(actor,[sql`with made as(insert into operation_incident_notes(incident_id,actor_id,body) select id,${actor.id},${b.body} from operation_incidents where id=${id} returning incident_id)
  insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'incident.note',incident_id,'Nota interna agregada' from made returning id`]);if(!r[2]?.length)throw notFound('Incidente no encontrado');return c.json({ok:true},201);
});
operationsConsole.get('/incidents/:id/notes',async c=>{
 const id=uuid(c.req.param('id')),p=parse(listSchema,c.req.query()),a=parseHistoryCursor(p.cursor);
 if(!(await db()`select id from operation_incidents where id=${id}`).length)throw notFound('Incidente no encontrado');
 return c.json(page(await db()`select id,actor_id,body,created_at,created_at::text as cursor_at from operation_incident_notes where incident_id=${id}
   and (${a.at}::timestamptz is null or (created_at,id)>(${a.at}::timestamptz,${a.id}::uuid)) order by created_at,id limit ${p.limit+1}`,p.limit));
});
