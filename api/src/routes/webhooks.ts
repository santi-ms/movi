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
  const body = (await c.req.json().catch(() => ({}))) as { type?: string; data?: { id?: string } };
  const paymentId = body.data?.id ?? c.req.query("data.id");
  if ((body.type ?? c.req.query("type")) !== "payment" || !paymentId) return c.json({ ok: true });
  const queryId = c.req.query('data.id') ?? '';
  if (String(paymentId) !== queryId || !validPaymentSignature(env.mpWebhookSecret, c.req.header('x-signature') ?? '', c.req.header('x-request-id') ?? '', queryId)) {
    return c.json({ error: { code: 'invalid_signature' } }, 401);
  }

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${env.mpAccessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return c.json({ ok: false }, 502);
  const payment = (await res.json()) as { id?: string | number; status: string; external_reference?: string; transaction_amount?: number; currency_id?: string };
  if (String(payment.id) !== queryId || !/^[0-9a-f-]{36}$/i.test(payment.external_reference ?? '') || payment.currency_id !== 'ARS' || !Number.isFinite(payment.transaction_amount)) {
    return c.json({ error: { code: 'payment_mismatch' } }, 422);
  }
  // Una aprobación válida nunca se revierte por una notificación vieja/rechazada.
  if (payment.status !== 'approved') return c.json({ ok: true });
  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${'ride:' + payment.external_reference},0))`,
    q`with receipt as (
      insert into payment_receipts(provider_id,ride_id,amount)
      select ${queryId}, r.id, p.amount from rides r join payment_checkouts p on p.ride_id = r.id
      where r.id = ${payment.external_reference!}::uuid and r.status = 'completed' and r.payment_method = 'mercadopago'
        and r.payment_status <> 'paid' and p.amount = ${payment.transaction_amount!}
        and p.amount = coalesce(r.final_price,r.price_estimate)+r.tip
      on conflict(provider_id) do nothing returning ride_id,amount
    ) update rides r set payment_status = 'paid', paid_at = now(), paid_amount = receipt.amount, updated_at = now()
      from receipt where r.id = receipt.ride_id returning r.id`,
    q`select provider_id from payment_receipts where provider_id = ${queryId} and ride_id = ${payment.external_reference!}::uuid and amount = ${payment.transaction_amount!}`,
  ]);
  if (!result[2]?.length) return c.json({ error: { code: 'payment_mismatch' } }, 422);
  return c.json({ ok: true });
});
