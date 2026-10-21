import {displayLocation} from './road-presentation.js';
import { db } from "../db.js";
import { env } from '../env.js';
import type { LatLng } from "../lib/geo.js";
import { reviewOffer } from './review-rides.js';
export const DISPATCH_LOCK = 'movi:dispatch:v1';

/**
 * Despacho para conductores reales. Igual que el simulador, no necesita procesos
 * de fondo: cada vez que un conductor en línea consulta su estado, el servidor le
 * ofrece el pedido más antiguo para el que él es el conductor disponible más
 * cercano. La oferta dura OFFER_TTL_S; si no contesta o rechaza, pasa al siguiente.
 */
export const DISPATCH_RADIUS_M = 6000;
export const OFFER_TTL_S = 20;
/** Sin respuesta de ningún conductor real en este tiempo, el pedido se da por perdido. */
export const REAL_SEARCH_TIMEOUT_S = 120;

/** ¿Hay algún conductor real libre cerca? Excluye a los que ya vieron este pedido. */
export async function hasAvailableDriver(rideType: string, at: LatLng, rideId: string | null = null, riderId: string | null = null, paymentMethod: string | null = null) {
  const rows = (await db()`
    select 1 from available_drivers a
    where a.ride_type = ${rideType}
      and (not a.is_review or ${env.mode === 'demo' && !env.demoReviewRides})
      and geo_distance_m(a.last_lat, a.last_lng, ${at.lat}, ${at.lng}) <= ${DISPATCH_RADIUS_M}
      and not exists (select 1 from ride_offers o where o.ride_id = ${rideId}::uuid and o.driver_id = a.id)
      and not exists (select 1 from user_blocks b where b.rider_id = ${riderId}::uuid and b.driver_id = a.id)
      and (${paymentMethod}::text is distinct from 'mercadopago' or ${!(env.mpAppId && env.mpClientSecret)}::boolean
        or exists (select 1 from driver_mp_accounts mp join driver_accounts mpa on mpa.id = mp.driver_account_id where mpa.driver_id = a.id))
    limit 1
  `) as unknown[];
  return rows.length > 0;
}

/** Conductores reales libres alrededor de un punto (para el mapa del pasajero). */
export async function nearbyRealDrivers(center: LatLng, riderId: string | null = null) {
  const rows = (await db()`
    select a.id, a.ride_type, a.last_lat, a.last_lng, a.last_heading,d.last_speed from available_drivers a join drivers d on d.id=a.id
    where (not is_review or ${env.mode === 'demo' && !env.demoReviewRides}) and geo_distance_m(a.last_lat, a.last_lng, ${center.lat}, ${center.lng}) <= 4000
      and not exists (select 1 from user_blocks b where b.rider_id = ${riderId}::uuid and b.driver_id = a.id)
    limit 20
  `) as { id: string; ride_type: string; last_lat: number; last_lng: number; last_heading: number | null; last_speed:number|null }[];
  return Promise.all(rows.map(async r=>({id:r.id,rideType:r.ride_type,...await displayLocation({lat:r.last_lat,lng:r.last_lng},r.last_heading,r.last_speed)})));
}

export type OfferRef ={ rideId: string; expiresAt: string | Date; pickupDistanceM: number };

/** Oferta vigente del conductor o, si está libre, una nueva (si le corresponde). */
export async function currentOrNewOffer(driverId: string): Promise<OfferRef | null> {
  const review = await reviewOffer(driverId);
  if (review) return review.offer;
  const sql = db();
  const result = await sql.transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK}, 0))`,
    q`with live as (
      select r.id as ride_id, r.offer_expires_at as expires_at, o.pickup_distance_m
      from rides r join ride_offers o on o.ride_id = r.id and o.driver_id = r.offer_driver_id
      join drivers d on d.id = r.offer_driver_id join driver_accounts a on a.driver_id = d.id
      where r.offer_driver_id = ${driverId} and r.status = 'searching' and r.offer_expires_at > clock_timestamp()
        and r.review_driver_account_id is null
        and not exists(select 1 from user_blocks b where b.rider_id = r.rider_id and b.driver_id = d.id)
        and d.is_online and a.status = 'approved' and (not a.is_review or ${env.mode === 'demo'})
        and d.location_at > clock_timestamp() - interval '45 seconds'
        and d.app_seen_at > clock_timestamp() - interval '30 seconds'
    ), me as (
      select * from available_drivers where id = ${driverId} and (not is_review or ${env.mode === 'demo' && !env.demoReviewRides})
    ), candidate as (
      select r.id, round(geo_distance_m(r.origin_lat, r.origin_lng, me.last_lat, me.last_lng))::int as dist
      from rides r cross join me
      where not exists(select 1 from live) and r.status = 'searching' and r.dispatch_mode = 'real'
        and r.review_driver_account_id is null
        and r.ride_type = me.ride_type and coalesce(r.dispatch_requested_at,r.requested_at) > clock_timestamp() - interval '120 seconds'
        and (r.offer_expires_at is null or r.offer_expires_at <= clock_timestamp())
        and geo_distance_m(r.origin_lat, r.origin_lng, me.last_lat, me.last_lng) <= ${DISPATCH_RADIUS_M}
        and not exists(select 1 from ride_offers o where o.ride_id = r.id and o.driver_id = me.id)
        and not exists(select 1 from user_blocks b where b.rider_id = r.rider_id and b.driver_id = me.id)
        and (r.payment_method <> 'mercadopago' or ${!(env.mpAppId && env.mpClientSecret)}::boolean or exists (select 1 from driver_mp_accounts mp join driver_accounts mpa on mpa.id = mp.driver_account_id where mpa.driver_id = me.id))
        and not exists(select 1 from available_drivers a where a.id <> me.id and a.ride_type = r.ride_type
          and not exists(select 1 from user_blocks b where b.rider_id = r.rider_id and b.driver_id = a.id)
          and (r.payment_method <> 'mercadopago' or ${!(env.mpAppId && env.mpClientSecret)}::boolean or exists (select 1 from driver_mp_accounts mp join driver_accounts mpa on mpa.id = mp.driver_account_id where mpa.driver_id = a.id))
          and (not a.is_review or ${env.mode === 'demo' && !env.demoReviewRides})
          and (geo_distance_m(r.origin_lat,r.origin_lng,a.last_lat,a.last_lng), a.id)
            < (geo_distance_m(r.origin_lat,r.origin_lng,me.last_lat,me.last_lng), me.id)
          and not exists(select 1 from ride_offers o where o.ride_id = r.id and o.driver_id = a.id))
      order by r.requested_at, r.id limit 1
    ), claimed as (
      update rides r set offer_driver_id = ${driverId}, offer_expires_at = clock_timestamp() + interval '20 seconds', updated_at = now()
      from candidate c where r.id = c.id and r.status = 'searching'
        and (r.offer_expires_at is null or r.offer_expires_at <= clock_timestamp())
      returning r.id, r.offer_expires_at, c.dist
    ), offered as (
      insert into ride_offers(ride_id,driver_id,pickup_distance_m,expires_at)
      select id, ${driverId}, dist, offer_expires_at from claimed
      returning ride_id, expires_at, pickup_distance_m
    ) select * from live union all select * from offered`,
  ]);
  const row = result[1]?.[0];
  return row ? { rideId: row.ride_id as string, expiresAt: row.expires_at as string, pickupDistanceM: Number(row.pickup_distance_m ?? 0) } : null;
}


/** Rechazo explícito: libera el pedido para el siguiente conductor. */
export async function rejectOffer(rideId: string, driverId: string) {
  await db().transaction((sql) => [
    sql`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK}, 0))`,
    sql`update ride_offers set status = 'rejected', responded_at = now()
        where ride_id = ${rideId} and driver_id = ${driverId} and status = 'offered'`,
    sql`update rides set offer_driver_id = null, offer_expires_at = null, updated_at = now(),
        status=case when review_driver_account_id is not null then 'canceled'::ride_status else status end,
        canceled_at=case when review_driver_account_id is not null then now() else canceled_at end,
        canceled_by=case when review_driver_account_id is not null then 'system' else canceled_by end
        where id = ${rideId} and offer_driver_id = ${driverId} and status = 'searching'`,
  ]);
}
