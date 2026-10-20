import {db} from '../db.js';
import {sha256} from '../lib/crypto.js';
import {ApiError} from '../lib/errors.js';
import {DISPATCH_LOCK} from './dispatch.js';
import {providerPaymentSchema} from './payment-provider.js';
export async function applyProviderPayment(id:string,raw:unknown){
 const parsed=providerPaymentSchema.safeParse(raw);if(!parsed.success||parsed.data.id!==id)throw new ApiError(422,'payment_mismatch','El pago no coincide con el viaje.');
 const p=parsed.data,status=['in_process','authorized'].includes(p.status)?'pending':p.status==='cancelled'?'rejected':p.status;
 // Partial refunds need an explicit allocation policy, never silently count as fully paid.
 if((p.transaction_amount_refunded??0)>0&&status!=='refunded')throw new ApiError(409,'partial_refund_review','El reembolso parcial requiere conciliación.');
 if(['refunded','charged_back'].includes(status)&&!p.date_last_updated)throw new ApiError(422,'payment_mismatch','Falta la fecha del cambio de pago.');
 const at=p.date_last_updated??new Date().toISOString(),cents=Math.round(p.transaction_amount*100),sql=db();
 let result;try{result=await sql.transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
  q`select pg_advisory_xact_lock(hashtextextended(${'ride:'+p.external_reference},0))`,
  q`select r.id from rides r join payment_checkouts c on c.ride_id=r.id where r.id=${p.external_reference} and r.status='completed' and r.payment_method='mercadopago' and c.amount*100=${cents} and (coalesce(r.final_price,r.price_estimate)+r.tip)*100=${cents} for update of r`,
  q`with valid as(select r.id from rides r join payment_checkouts c on c.ride_id=r.id where r.id=${p.external_reference} and r.status='completed' and r.payment_method='mercadopago' and c.amount*100=${cents} and (coalesce(r.final_price,r.price_estimate)+r.tip)*100=${cents}
   and not exists(select 1 from payment_receipts pr where pr.ride_id=r.id and pr.provider_id<>${id}))
   insert into provider_payments(provider_id,ride_id,amount_cents,currency,status,provider_updated_at)
   select ${id},id,${cents},'ARS',${status},${at}::timestamptz from valid
   on conflict(provider_id) do update set status=excluded.status,provider_updated_at=excluded.provider_updated_at,updated_at=now()
    where provider_payments.ride_id=excluded.ride_id and provider_payments.amount_cents=excluded.amount_cents
    and excluded.provider_updated_at>=provider_payments.provider_updated_at
    and (provider_payments.status not in ('approved','refunded','charged_back') or excluded.status in ('approved','refunded','charged_back'))
    and (provider_payments.status not in ('refunded','charged_back') or excluded.status in ('refunded','charged_back'))
   returning *`,
  q`insert into payment_events(event_key,provider_id,status,provider_updated_at)
    select ${sha256(id+':'+status+':'+(p.date_last_updated??'legacy'))},provider_id,${status},${at}::timestamptz from provider_payments where provider_id=${id} and ride_id=${p.external_reference} and amount_cents=${cents} on conflict do nothing`,
  q`insert into payment_receipts(provider_id,ride_id,amount) select provider_id,ride_id,amount_cents/100.0 from provider_payments where provider_id=${id} and ride_id=${p.external_reference} and status='approved' on conflict do nothing`,
  q`update rides r set payment_status=case p.status when 'approved' then 'paid' when 'rejected' then 'failed' else p.status end,
    paid_amount=case when p.status='approved' then p.amount_cents/100.0 when p.status in ('refunded','charged_back') then 0 else r.paid_amount end,
    paid_at=case when p.status='approved' then coalesce(r.paid_at,now()) else r.paid_at end,updated_at=now()
    from provider_payments p where p.provider_id=${id} and p.ride_id=${p.external_reference} and p.amount_cents=${cents} and r.payment_status is distinct from case p.status when 'approved' then 'paid' when 'rejected' then 'failed' else p.status end and r.id=p.ride_id`,
  q`select provider_id from provider_payments where provider_id=${id} and ride_id=${p.external_reference} and amount_cents=${cents}`,
 ]);}catch(e){if((e as any).code==='23505')throw new ApiError(422,'payment_mismatch','El pago ya corresponde a otro recurso.');throw e;}
 if(!result[7]?.length)throw new ApiError(422,'payment_mismatch','El pago no coincide con el viaje.');return {ok:true};
}
