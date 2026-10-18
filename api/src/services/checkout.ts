import { db } from '../db.js';
import { env } from '../env.js';
import { ApiError, conflict } from '../lib/errors.js';
import type { RideRow } from './rides.js';

export async function checkoutFor(ride: RideRow) {
  if (!env.mpAccessToken) throw new ApiError(501, 'mp_not_configured', 'Mercado Pago todavía no está activado.');
  if (ride.status !== 'completed' || ride.payment_method !== 'mercadopago') throw conflict('Este viaje no admite este cobro.', 'not_payable');
  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${'ride:' + ride.id},0))`,
    q`insert into payment_checkouts(ride_id,amount)
      select id, coalesce(final_price,price_estimate)+tip from rides where id = ${ride.id}
        and payment_status <> 'paid' and status = 'completed' and payment_method = 'mercadopago'
      on conflict(ride_id) do nothing returning amount`,
    q`select p.*, r.payment_status from payment_checkouts p join rides r on r.id = p.ride_id where p.ride_id = ${ride.id}`,
  ]);
  const row = result[2]?.[0];
  if (!row || row.payment_status === 'paid') throw conflict('Este viaje ya está pagado.', 'already_paid');
  if (row.state === 'ready' && row.url) return { url: row.url as string };
  if (!result[1]?.length) throw conflict('El pago está en preparación o requiere conciliación. No vuelvas a cobrarlo.', 'payment_in_progress');
  try {
    const response = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${env.mpAccessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: ride.id, title: `Viaje MOVI a ${ride.dest_title}`, quantity: 1, unit_price: Number(row.amount), currency_id: 'ARS' }],
        external_reference: ride.id,
        notification_url: env.publicBaseUrl ? `${env.publicBaseUrl}/v1/webhooks/mercadopago` : undefined,
        back_urls: { success: 'movi://pago/ok', failure: 'movi://pago/error', pending: 'movi://pago/pendiente' }, auto_return: 'approved',
      }),
    });
    if (!response.ok) throw new Error('provider');
    const preference = await response.json() as { id?: string; init_point?: string };
    if (!preference.id || !preference.init_point || new URL(preference.init_point).protocol !== 'https:') throw new Error('invalid_response');
    await db()`update payment_checkouts set state = 'ready', preference_id = ${preference.id}, url = ${preference.init_point} where ride_id = ${ride.id}`;
    return { url: preference.init_point };
  } catch {
    await db()`update payment_checkouts set state = 'uncertain' where ride_id = ${ride.id} and state = 'creating'`;
    throw new ApiError(502, 'payment_uncertain', 'No pudimos confirmar el enlace. El pago requiere conciliación antes de reintentar.');
  }
}
