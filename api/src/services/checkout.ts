import {MercadoPagoProvider} from './payment-provider.js';
import { db } from '../db.js';
import { env } from '../env.js';
import { ApiError, conflict } from '../lib/errors.js';
import { driverAccessToken, splitEnabled } from './mp-marketplace.js';
import type { RideRow } from './rides.js';

/**
 * Link de pago de Mercado Pago (Checkout Pro) para un viaje terminado. Con el reparto activo (MP_APP_ID) la preferencia se crea con el
 * token del conductor y lleva la comisión de MOVI como `marketplace_fee` (sobre la tarifa; la propina va entera al conductor).
 * Sin el reparto, el cobro entra todo a la cuenta de MOVI como antes.
 */
export async function checkoutFor(ride: RideRow) {
  if (!env.mpAccessToken) throw new ApiError(501, 'mp_not_configured', 'Mercado Pago todavía no está activado.');
  if (ride.status !== 'completed' || ride.payment_method !== 'mercadopago') throw conflict('Este viaje no admite este cobro.', 'not_payable');
  const split = splitEnabled();

  // El token del conductor se resuelve ANTES de reservar el cobro: si falta, no queda un cobro "en preparación" colgado.
  let collector: { token: string; mpUserId: string } | null = null;
  if (split) {
    const [ready] = await db()`select 1 from payment_checkouts where ride_id = ${ride.id} and state = 'ready' and url is not null`;
    if (!ready) {
      if (!ride.driver_id) throw conflict('Este viaje no tiene conductor.', 'not_payable');
      const [account] = await db()`select id from driver_accounts where driver_id = ${ride.driver_id}`;
      if (!account) throw conflict('El conductor no tiene Mercado Pago conectado.', 'driver_mp_missing');
      collector = await driverAccessToken(account.id as string);
    }
  }

  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${'ride:' + ride.id},0))`,
    q`insert into payment_checkouts(ride_id,amount,marketplace_fee_cents,collector_mp_user_id)
      select id, coalesce(final_price,price_estimate)+tip,
        case when ${split}::boolean then least(
          round(coalesce(final_price,price_estimate)*100*coalesce((select commission_bps from commission_rules where effective_at<=now() order by effective_at desc limit 1),0)/10000.0)::int,
          round(coalesce(final_price,price_estimate)*100)::int) end,
        ${collector?.mpUserId ?? null}
      from rides where id = ${ride.id}
        and payment_status not in ('paid','refunded','charged_back') and status = 'completed' and payment_method = 'mercadopago'
      on conflict(ride_id) do nothing returning amount`,
    q`select p.*, r.payment_status from payment_checkouts p join rides r on r.id = p.ride_id where p.ride_id = ${ride.id}`,
  ]);
  const row = result[2]?.[0];
  if (!row || ['paid','refunded','charged_back'].includes(String(row.payment_status))) throw conflict('Este viaje ya está pagado.', 'already_paid');
  if (row.state === 'ready' && row.url) return { url: row.url as string };
  if (!result[1]?.length) throw conflict('El pago está en preparación o requiere conciliación. No vuelvas a cobrarlo.', 'payment_in_progress');
  try {
    const feeCents = Number(row.marketplace_fee_cents ?? 0);
    const provider = new MercadoPagoProvider(globalThis.fetch, split ? collector!.token : env.mpAccessToken);
    const preference = await provider.checkout({
        items: [{ id: ride.id, title: `Viaje MOVI a ${ride.dest_title}`, quantity: 1, unit_price: Number(row.amount), currency_id: 'ARS' }],
        external_reference: ride.id,
        notification_url: env.publicBaseUrl ? `${env.publicBaseUrl}/v1/webhooks/mercadopago` : undefined,
        back_urls: { success: 'movi://pago/ok', failure: 'movi://pago/error', pending: 'movi://pago/pendiente' }, auto_return: 'approved',
        ...(split ? { marketplace: env.mpAppId, ...(feeCents > 0 ? { marketplace_fee: feeCents / 100 } : {}) } : {}),
    }, ride.id);
    if (!preference.id || !preference.init_point || new URL(preference.init_point).protocol !== 'https:') throw new Error('invalid_response');
    await db()`update payment_checkouts set state = 'ready', preference_id = ${preference.id}, url = ${preference.init_point} where ride_id = ${ride.id}`;
    return { url: preference.init_point };
  } catch {
    await db()`update payment_checkouts set state = 'uncertain' where ride_id = ${ride.id} and state = 'creating'`;
    throw new ApiError(502, 'payment_uncertain', 'No pudimos confirmar el enlace. El pago requiere conciliación antes de reintentar.');
  }
}
