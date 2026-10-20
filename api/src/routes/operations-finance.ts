import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {env} from '../env.js';
import {parse,conflict,notFound} from '../lib/errors.js';
import {historyCursor,parseHistoryCursor} from '../lib/history-cursor.js';
import {calculateSettlement,csvCell,type SettlementTrip} from '../lib/settlement.js';
import {opsAtomic,requireOps,type OpsEnv,type Actor} from '../services/operation-access.js';
export const operationsFinance=new Hono<OpsEnv>();
const idSchema=z.uuid(),reason=z.string().trim().min(10).max(300);
const uuid=(v:string)=>parse(idSchema,v);
const periodSchema=z.object({driverId:z.uuid(),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}).optional()})
 .transform(b=>({...b,endsAt:b.endsAt??new Date(Date.parse(b.startsAt)+env.settlementPeriodDays*86400000).toISOString()}))
 .refine(b=>Date.parse(b.endsAt)>Date.parse(b.startsAt)&&Date.parse(b.endsAt)-Date.parse(b.startsAt)<=32*86400000,{message:'El período debe ser positivo y no superar 32 días'});
operationsFinance.get('/metrics',async c=>{
 const p=parse(z.object({from:z.iso.date(),to:z.iso.date(),grain:z.enum(['day','week','month']).default('day')}).refine(p=>Date.parse(p.to)>=Date.parse(p.from)&&Date.parse(p.to)-Date.parse(p.from)<=366*86400000),c.req.query());
 const rows=await db()`with scoped as(select *,date_trunc(${p.grain},requested_at at time zone 'America/Argentina/Buenos_Aires')::date as bucket from rides
   where requested_at>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires' and requested_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires')
   select bucket,count(*)::int as requested,
   jsonb_build_object('searching',count(*) filter(where status='searching'),'accepted',count(*) filter(where status='accepted'),
    'arrived',count(*) filter(where status='arrived'),'in_progress',count(*) filter(where status='in_progress'),
    'completed',count(*) filter(where status='completed'),'canceled',count(*) filter(where status='canceled'),'noDrivers',count(*) filter(where status='no_drivers')) as states,
   jsonb_build_object('rider',count(*) filter(where canceled_by='rider'),'driver',count(*) filter(where canceled_by='driver'),'system',count(*) filter(where canceled_by='system')) as canceled_by,
   count(*) filter(where status='canceled')::float/nullif(count(*),0) as cancellation_rate,
   avg(greatest(0,extract(epoch from accepted_at-requested_at))) filter(where accepted_at is not null) as acceptance_seconds,
   avg(greatest(0,extract(epoch from arrived_at-accepted_at))) filter(where arrived_at is not null and accepted_at is not null) as pickup_seconds,
   avg(greatest(0,extract(epoch from completed_at-started_at))) filter(where status='completed' and started_at is not null) as duration_seconds,
   sum(distance_m) filter(where status='completed') as distance_m
   from scoped group by bucket order by bucket`;
 // Financials use COMPLETION time, not request time; no names/IDs/coordinates.
 const financials=await db()`select date_trunc(${p.grain},completed_at at time zone 'America/Argentina/Buenos_Aires')::date as bucket,payment_method,
   sum(coalesce(final_price,price_estimate)*100)::bigint as fare_cents,sum(tip*100)::bigint as tip_cents,
   sum(coalesce(paid_amount,0)*100)::bigint as confirmed_cents,avg(rating) as rating
   from rides where status='completed' and completed_at>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires'
   and completed_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires' group by bucket,payment_method order by bucket,payment_method`;
 const [people]=await db()`select
   (select count(*)::int from driver_accounts where not is_review and created_at>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires' and created_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires') as registered_drivers,
   (select count(*)::int from driver_accounts where status='approved' and not is_review) as approved_drivers_now,
   (select count(*)::int from available_drivers where not is_review) as available_drivers_now,
   (select count(distinct driver_id)::int from rides where status='completed' and completed_at>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires' and completed_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires') as active_drivers,
   (select count(*)::int from drivers where is_online and not is_simulated) as online_drivers_now,
   (select count(*)::int from users where not is_review and created_at>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires' and created_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires') as new_passengers,
   (select count(*)::int from (select rider_id from rides where rider_id is not null and status='completed'
     and completed_at<(${p.to}::date+1)::timestamp at time zone 'America/Argentina/Buenos_Aires' group by rider_id
     having count(*)>1 and max(completed_at)>=${p.from}::date::timestamp at time zone 'America/Argentina/Buenos_Aires') repeaters) as recurring_passengers`;
 return c.json({timezone:'America/Argentina/Buenos_Aires',grain:p.grain,period:{from:p.from,to:p.to},rides:rows,financials,people});
});
operationsFinance.get('/commission-rules',async c=>{
 requireOps(c.get('actor'),['admin']);const p=parse(z.object({limit:z.coerce.number().int().min(1).max(100).default(30),cursor:z.string().optional()}),c.req.query()),a=parseHistoryCursor(p.cursor);
 const rows=await db()`select *,effective_at::text as cursor_at from commission_rules where (${a.at}::timestamptz is null or (effective_at,id)>(${a.at}::timestamptz,${a.id}::uuid)) order by effective_at,id limit ${p.limit+1}`;
 const items=rows.slice(0,p.limit),last=items.at(-1);return c.json({items,nextCursor:rows.length>p.limit&&last?historyCursor(last.cursor_at as string,last.id as string):null});
});
operationsFinance.post('/commission-rules',async c=>{
 const actor=c.get('actor'),b=parse(z.object({effectiveAt:z.iso.datetime({offset:true}),commissionBps:z.number().int().min(0).max(10000),reason}).strict(),await c.req.json()),sql=db();
 const r=await opsAtomic(actor,[sql`with made as(insert into commission_rules(effective_at,commission_bps,created_by)
   select ${b.effectiveAt}::timestamptz,${b.commissionBps},${actor.id} where not exists(select 1 from settlement_periods where state<>'draft' and ends_at>${b.effectiveAt}::timestamptz) returning id),
   audited as(insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'commission.created',id,${b.reason} from made) select id from made`],['admin']);
 if(!r[2]?.length)throw conflict('La vigencia modificaría un período cerrado.','rule_locked_history');return c.json(r[2]![0],201);
});
operationsFinance.post('/settlements',async c=>{
 const actor=c.get('actor'),b=parse(periodSchema,await c.req.json()),sql=db();
 const r=await opsAtomic(actor,[sql`with made as(insert into settlement_periods(driver_id,starts_at,ends_at)
   select ${b.driverId},${b.startsAt}::timestamptz,${b.endsAt}::timestamptz where not exists(select 1 from settlement_periods where driver_id=${b.driverId}
     and (starts_at,ends_at) overlaps (${b.startsAt}::timestamptz,${b.endsAt}::timestamptz) and (starts_at<>${b.startsAt}::timestamptz or ends_at<>${b.endsAt}::timestamptz))
   on conflict(driver_id,starts_at,ends_at) do nothing returning id),
   audited as(insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'settlement.draft',id,'Creación de período de cálculo' from made)
   select id from made union all select id from settlement_periods where driver_id=${b.driverId} and starts_at=${b.startsAt}::timestamptz and ends_at=${b.endsAt}::timestamptz`],['admin']);
 if(!r[2]?.length)throw conflict('El período se superpone con otro.','period_overlap');return c.json(r[2]![0],201);
});
async function closePeriod(actor:Actor,id:string){
 requireOps(actor,['admin']);const sql=db();const [period]=await sql`select * from settlement_periods where id=${id}`;
 if(!period)throw notFound('Período no encontrado');if(period.state!=='draft')return period;
 if(new Date(period.ends_at as string).getTime()>Date.now())throw conflict('El período todavía no terminó.','period_not_finished');
 const [data]=await sql`select settlement_source(${period.driver_id},${period.starts_at}::timestamptz,${period.ends_at}::timestamptz) as source`;
 const trips=data!.source as SettlementTrip[];
 if(!(await sql`select id from commission_rules where effective_at<=${period.starts_at}::timestamptz limit 1`).length)throw conflict('Falta una regla vigente al iniciar el período.','commission_rule_required');
 const calculated=calculateSettlement(trips);
 const r=await opsAtomic(actor,[sql`select id from settlement_periods where id=${id} for update`,
  sql`with changed as(update settlement_periods set state='closed',snapshot=${JSON.stringify(calculated.snapshot)}::jsonb,checksum=${calculated.checksum},closed_at=now()
    where id=${id} and state='draft' and settlement_source(driver_id,starts_at,ends_at)=${JSON.stringify(trips)}::jsonb returning *),
   audited as(insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'settlement.closed',id,'Cierre inmutable de cálculo, sin transferencia' from changed)
   select * from changed union all select * from settlement_periods where id=${id} and state<>'draft'`],['admin']);
 const row=r[3]?.[0];if(!row)throw conflict('Cambiaron viajes o reglas durante el cálculo. Reintentá el cierre.','settlement_conflict');return row;
}
operationsFinance.post('/settlements/:id/close',async c=>c.json(await closePeriod(c.get('actor'),uuid(c.req.param('id')))));
operationsFinance.get('/settlements',async c=>{
 requireOps(c.get('actor'),['admin']);const p=parse(z.object({driverId:z.uuid().optional(),limit:z.coerce.number().int().min(1).max(100).default(30),cursor:z.string().optional()}),c.req.query()),a=parseHistoryCursor(p.cursor);
 const rows=await db()`select *,created_at::text as cursor_at from settlement_periods where (${p.driverId??null}::uuid is null or driver_id=${p.driverId??null}::uuid)
   and (${a.at}::timestamptz is null or (created_at,id)<(${a.at}::timestamptz,${a.id}::uuid)) order by created_at desc,id desc limit ${p.limit+1}`;
 const items=rows.slice(0,p.limit),last=items.at(-1);return c.json({items,nextCursor:rows.length>p.limit&&last?historyCursor(last.cursor_at as string,last.id as string):null});
});
operationsFinance.post('/settlements/:id/adjustments',async c=>{
 const actor=c.get('actor'),id=uuid(c.req.param('id')),b=parse(z.object({amountCents:z.number().int().safe().min(-100000000).max(100000000),reason,idempotencyKey:z.uuid()}).strict(),await c.req.json()),sql=db();
 requireOps(actor,['admin']);
 const [existing]=await sql`select * from settlement_adjustments where period_id=${id} and idempotency_key=${b.idempotencyKey}`;
 if(existing){if(Number(existing.amount_cents)!==b.amountCents||existing.reason!==b.reason)throw conflict('La clave ya tiene otro ajuste.','idempotency_conflict');return c.json(existing);}
 const r=await opsAtomic(actor,[sql`with made as(insert into settlement_adjustments(period_id,amount_cents,reason,idempotency_key,actor_id)
   select id,${b.amountCents},${b.reason},${b.idempotencyKey},${actor.id} from settlement_periods where id=${id} and state in ('closed','adjusted')
   on conflict(period_id,idempotency_key) do nothing returning *), changed as(update settlement_periods set state='adjusted' where id in(select period_id from made)),
   audited as(insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'settlement.adjusted',period_id,${b.reason} from made) select * from made`],['admin']);
 const row=r[2]?.[0];if(!row){const [retry]=await sql`select * from settlement_adjustments where period_id=${id} and idempotency_key=${b.idempotencyKey}`;
   if(retry&&Number(retry.amount_cents)===b.amountCents&&retry.reason===b.reason)return c.json(retry);
   throw conflict('El período no está cerrado o la clave está ocupada.','adjustment_unavailable');}return c.json(row,201);
});
operationsFinance.get('/settlements/:id',async c=>{
 requireOps(c.get('actor'),['admin']);const id=uuid(c.req.param('id'));const [p]=await db()`select p.*,case when p.driver_id is null then null when p.state='draft' then false else settlement_source(p.driver_id,p.starts_at,p.ends_at) is distinct from (select coalesce(jsonb_agg(x.value-'commissionCents' order by x.ordinality),'[]'::jsonb) from jsonb_array_elements(p.snapshot->'items') with ordinality x) end as source_changed from settlement_periods p where id=${id}`;
 if(!p)throw notFound('Período no encontrado');const adjustments=await db()`select id,amount_cents,reason,created_at from settlement_adjustments where period_id=${id} order by created_at,id`;
 const sum=adjustments.reduce((n,a)=>n+BigInt(a.amount_cents as string),0n);
 const base=(p.snapshot as {totals?:{balanceCents:number}}).totals?.balanceCents??0,adjusted=BigInt(base)+sum;
 if(adjusted>BigInt(Number.MAX_SAFE_INTEGER)||adjusted<BigInt(Number.MIN_SAFE_INTEGER))throw conflict('Saldo fuera de rango.','invalid_money');
 return c.json({...p,adjustments,adjustmentCents:Number(sum),balanceCents:Number(adjusted)});
});
operationsFinance.get('/settlements/:id/export',async c=>{
 const actor=c.get('actor');requireOps(actor,['admin']);const id=uuid(c.req.param('id'));
 const r=await opsAtomic(actor,[db()`select * from settlement_periods where id=${id}`,db()`insert into operation_audit(actor_id,action,target_id,reason) select ${actor.id},'settlement.export',id,'Exportación de cálculo sin transferencia' from settlement_periods where id=${id}`],['admin']);
 const p=r[2]?.[0];if(!p)throw notFound('Período no encontrado');if(p.state==='draft')throw conflict('Cerrá el período antes de exportar.','period_draft');
 const rows=((p.snapshot as {items:Record<string,unknown>[]}).items??[]).map(t=>[t.rideId,t.fareCents,t.tipCents,t.paidCents,t.commissionCents,t.paymentMethod,0].map(csvCell).join(','));
 const adjustments=await db()`select id,amount_cents from settlement_adjustments where period_id=${id} order by created_at,id`;
 rows.push(...adjustments.map(a=>[a.id,0,0,0,0,'adjustment',Number(a.amount_cents)].map(csvCell).join(',')));
 c.header('Content-Type','text/csv; charset=utf-8');c.header('Cache-Control','no-store');c.header('Content-Disposition',`attachment; filename="settlement-${id}.csv"`);
 return c.body('ride_id,fare_cents,tip_cents,paid_cents,commission_cents,method,adjustment_cents\r\n'+rows.join('\r\n')+'\r\n');
});
