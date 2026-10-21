import {validTwilioCallback,updateSmsDelivery} from '../services/sms-delivery.js';
import {paymentProvider} from '../services/payment-provider.js';
import {applyProviderPayment} from '../services/payment-events.js';
import { Hono } from "hono";
import { db } from "../db.js";
import { env } from "../env.js";
import { validPaymentSignature } from '../services/payment-signature.js';

export const webhooks = new Hono();

/**
 * Notificación de Mercado Pago. No confiamos en el cuerpo: consultamos el pago
 * a la API con nuestro token y recién ahí marcamos el viaje como pagado.
 */
webhooks.post("/mercadopago", async (c) => {
  if (!env.mpAccessToken) return c.json({ ok: true });
  if (!env.mpWebhookSecret) return c.json({ error: { code: 'webhook_not_configured' } }, 503);
  const body = (await c.req.json().catch(() => ({}))) as { type?: string; action?: string; data?: { id?: string } };
  const paymentId = String(body.data?.id ?? c.req.query("data.id") ?? "");
  if ((body.type ?? c.req.query("type")) !== "payment" || !paymentId) {
    // Eventos que el panel de Mercado Pago también manda (contracargos, reclamos, fraude, vinculación de aplicaciones, órdenes comerciales):
    // se responde 200 para que no los reintente y queda constancia del tipo en los registros, sin contenido ni identificadores. No se verifican
    // ni cambian ningún dato.
    const safe = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_.:-]{1,60}$/.test(v) ? v : 'otro');
    console.log(JSON.stringify({ event: 'mp_webhook_ignored', type: safe(body.type ?? c.req.query('type')), action: safe(body.action ?? c.req.query('action')) }));
    return c.json({ ok: true });
  }
  const queryId = c.req.query('data.id') ?? '';
  if (String(paymentId) !== queryId || !validPaymentSignature(env.mpWebhookSecret, c.req.header('x-signature') ?? '', c.req.header('x-request-id') ?? '', queryId)) {
    return c.json({ error: { code: 'invalid_signature' } }, 401);
  }

  const payment=await paymentProvider().payment(String(paymentId));
  return c.json(await applyProviderPayment(String(paymentId),payment));
});

webhooks.post('/twilio/status',async c=>{
 if(!env.twilio.authToken||!env.publicBaseUrl)return c.json({error:{code:'sms_not_configured'}},503);
 const text=await c.req.text();if(text.length>10000)return c.json({error:{code:'too_large'}},413);
 const fields=Object.fromEntries(new URLSearchParams(text));
 if(!validTwilioCallback(env.publicBaseUrl+'/v1/webhooks/twilio/status',fields,c.req.header('x-twilio-signature')??'',env.twilio.authToken))return c.json({error:{code:'invalid_signature'}},401);
 await updateSmsDelivery(fields.MessageSid??'',fields.MessageStatus??'');return c.json({ok:true});
});
