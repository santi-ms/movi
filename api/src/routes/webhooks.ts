import { Hono } from "hono";
import { db } from "../db.js";
import { env } from "../env.js";

export const webhooks = new Hono();

/**
 * Notificación de Mercado Pago. No confiamos en el cuerpo: consultamos el pago
 * a la API con nuestro token y recién ahí marcamos el viaje como pagado.
 */
webhooks.post("/mercadopago", async (c) => {
  if (!env.mpAccessToken) return c.json({ ok: true });
  const body = (await c.req.json().catch(() => ({}))) as { type?: string; data?: { id?: string } };
  const paymentId = body.data?.id ?? c.req.query("data.id");
  if ((body.type ?? c.req.query("type")) !== "payment" || !paymentId) return c.json({ ok: true });

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${env.mpAccessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return c.json({ ok: false }, 502);
  const payment = (await res.json()) as { status: string; external_reference?: string };
  if (payment.external_reference) {
    const status = payment.status === "approved" ? "paid" : payment.status === "rejected" ? "failed" : "pending";
    await db()`update rides set payment_status = ${status}, updated_at = now() where id = ${payment.external_reference}`;
  }
  return c.json({ ok: true });
});
