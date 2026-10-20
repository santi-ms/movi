import {Hono} from 'hono';
import {z} from 'zod';
import {db} from '../db.js';
import {parse} from '../lib/errors.js';
import {historyCursor,parseHistoryCursor} from '../lib/history-cursor.js';
import {opsAtomic,requireOps,type OpsEnv} from '../services/operation-access.js';
export const operationsPayments=new Hono<OpsEnv>();
const day=z.iso.date().refine(v=>Date.parse(v)<=Date.now(),'Fecha futura');
operationsPayments.post('/payments/reconcile',async c=>{
 const a=c.get('actor');requireOps(a,['admin']);const b=parse(z.object({day,reason:z.string().trim().min(10).max(300)}).strict(),await c.req.json());
 const r=await opsAtomic(a,[db()`with scoped as(select r.*,p.provider_id,p.status as provider_status,p.amount_cents,c.amount as checkout_amount
  from rides r join payment_checkouts c on c.ride_id=r.id left join provider_payments p on p.ride_id=r.id
  where r.payment_method='mercadopago' and (r.completed_at at time zone 'America/Argentina/Buenos_Aires')::date=${b.day}::date),
 issues as(select id,'unobserved_payment' as issue from scoped where provider_id is null
  union all select id,'amount_mismatch' from scoped where amount_cents is not null and (amount_cents<>(coalesce(final_price,price_estimate)+tip)*100 or amount_cents<>checkout_amount*100)
  union all select id,'state_mismatch' from scoped where provider_status is not null and payment_status<>case provider_status when 'approved' then 'paid' when 'rejected' then 'failed' else provider_status end
  union all select r.id,'closed_period_changed' from scoped r join settlement_periods s on s.driver_id=r.driver_id and r.completed_at>=s.starts_at and r.completed_at<s.ends_at and s.state<>'draft'
    where r.payment_status in ('refunded','charged_back') and s.snapshot->'items' @> jsonb_build_array(jsonb_build_object('rideId',r.id,'paymentStatus','paid')))
 insert into payment_reconciliation(day,ride_id,issue) select ${b.day}::date,id,issue from issues on conflict do nothing returning id`,
 db()`insert into operation_audit(actor_id,action,reason) values(${a.id},'payments.reconciled',${b.reason})`],['admin']);
 return c.json({day:b.day,newIssues:r[2]!.length,source:'local_verified_webhooks',transferPerformed:false});
});
operationsPayments.get('/payments/reconciliation',async c=>{requireOps(c.get('actor'));const p=parse(z.object({day,limit:z.coerce.number().int().min(1).max(100).default(50),cursor:z.string().optional()}),c.req.query()),page=parseHistoryCursor(p.cursor);
 const rows=await db()`select *,created_at::text as cursor_at from payment_reconciliation where day=${p.day}::date and (${page.at}::timestamptz is null or (created_at,id)>(${page.at}::timestamptz,${page.id}::uuid)) order by created_at,id limit ${p.limit+1}`;
 const issues=rows.slice(0,p.limit),last=issues.at(-1);return c.json({issues,nextCursor:rows.length>p.limit&&last?historyCursor(String(last.cursor_at),String(last.id)):null});});
