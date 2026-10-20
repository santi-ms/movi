import {z} from 'zod';
import {env} from '../env.js';
import {ApiError} from '../lib/errors.js';
export const providerPaymentSchema=z.object({id:z.union([z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),z.number().int().nonnegative()]).transform(String),status:z.enum(['pending','in_process','authorized','approved','rejected','cancelled','refunded','charged_back']),external_reference:z.uuid(),transaction_amount:z.number().finite().nonnegative().max(100000000).multipleOf(.01),currency_id:z.literal('ARS'),date_last_updated:z.iso.datetime({offset:true}).optional(),transaction_amount_refunded:z.number().nonnegative().optional()});
export type ProviderPayment=z.infer<typeof providerPaymentSchema>;
export interface PaymentProvider {payment(id:string):Promise<unknown>;checkout(body:unknown,key:string):Promise<{id:string;init_point:string}>}
export class MercadoPagoProvider implements PaymentProvider{
 constructor(private readonly transport:typeof fetch,private readonly token:string){}
 async payment(id:string){const r=await this.transport('https://api.mercadopago.com/v1/payments/'+encodeURIComponent(id),{headers:{Authorization:`Bearer ${this.token}`},signal:AbortSignal.timeout(8000)});if(!r.ok)throw new ApiError(502,'payment_provider_unavailable','No pudimos consultar el pago.');return r.json();}
 async checkout(body:unknown,key:string){const r=await this.transport('https://api.mercadopago.com/checkout/preferences',{method:'POST',headers:{Authorization:`Bearer ${this.token}`,'Content-Type':'application/json','X-Idempotency-Key':key},signal:AbortSignal.timeout(8000),body:JSON.stringify(body)});if(!r.ok)throw Error('provider');return r.json() as Promise<{id:string;init_point:string}>;}
}
// Fetch is resolved at invocation, so tests can inject a transport which forbids external services.
export const paymentProvider=()=>new MercadoPagoProvider(globalThis.fetch,env.mpAccessToken);
