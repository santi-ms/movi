import { db } from "../db.js";
import { env } from '../env.js';
import type { LatLng } from "../lib/geo.js";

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
export async function hasAvailableDriver(rideType: string, at: LatLng, rideId: string | null = null) {
  const rows = (await db()`
    select 1 from available_drivers a
    where a.ride_type = ${rideType}
      and (not a.is_review or ${env.mode === 'demo'})
      and geo_distance_m(a.last_lat, a.last_lng, ${at.lat}, ${at.lng}) <= ${DISPATCH_RADIUS_M}
      and not exists (select 1 from ride_offers o where o.ride_id = ${rideId}::uuid and o.driver_id = a.id)
    limit 1
  `) as unknown[];
  return rows.length > 0;
}

/** Conductores reales libres alrededor de un punto (para el mapa del pasajero). */
export async function nearbyRealDrivers(center: LatLng) {
  const rows = (await db()`
    select id, ride_type, last_lat, last_lng, last_heading from available_drivers
    where (not is_review or ${env.mode === 'demo'}) and geo_distance_m(last_lat, last_lng, ${center.lat}, ${center.lng}) <= 4000
    limit 20
  `) as { id: string; ride_type: string; last_lat: number; last_lng: number; last_heading: number | null }[];
  return rows.map((r) => ({ id: r.id, rideType: r.ride_type, lat: r.last_lat, lng: r.last_lng, heading: r.last_heading ?? 0 }));
}

export type OfferRef ={ rideId: string; expiresAt: string | Date; pickupDistanceM: number };

/** Oferta vigente del conductor o, si está libre, una nueva (si le corresponde). */
export async function currentOrNewOffer(driverId: string): Promise<OfferRef | null> {
  const [live] = (await db()`
    select r.id, r.offer_expires_at, o.pickup_distance_m from rides r
    left join ride_offers o on o.ride_id = r.id and o.driver_id = r.offer_driver_id
    where r.offer_driver_id = ${driverId} and r.status = 'searching' and r.offer_expires_at > now()
    limit 1
  `) as { id: string; offer_expires_at: string; pickup_distance_m: number | null }[];
  if (live) return { rideId: live.id, expiresAt: live.offer_expires_at, pickupDistanceM: live.pickup_distance_m ?? 0 };

  const [me] = (await db()`
    select id, ride_type, last_lat, last_lng from available_drivers where id = ${driverId} and (not is_review or ${env.mode === 'demo'})
  `) as { id: string; ride_type: string; last_lat: number; last_lng: number }[];
  if (!me) return null;

  const [candidate] = (await db()`
    select r.id, round(geo_distance_m(r.origin_lat, r.origin_lng, ${me.last_lat}, ${me.last_lng}))::int as dist
    from rides r
    where r.status = 'searching' and r.dispatch_mode = 'real' and r.ride_type = ${me.ride_type}
      and r.requested_at > now() - ${`${REAL_SEARCH_TIMEOUT_S} seconds`}::interval
      and (r.offer_expires_at is null or r.offer_expires_at <= now())
      and geo_distance_m(r.origin_lat, r.origin_lng, ${me.last_lat}, ${me.last_lng}) <= ${DISPATCH_RADIUS_M}
      and not exists (select 1 from ride_offers o where o.ride_id = r.id and o.driver_id = ${driverId})
      and not exists (
        select 1 from available_drivers a
        where a.id <> ${driverId} and a.ride_type = r.ride_type
          and (not a.is_review or ${env.mode === 'demo'})
          and geo_distance_m(r.origin_lat, r.origin_lng, a.last_lat, a.last_lng)
            < geo_distance_m(r.origin_lat, r.origin_lng, ${me.last_lat}, ${me.last_lng})
          and not exists (select 1 from ride_offers o2 where o2.ride_id = r.id and o2.driver_id = a.id)
      )
    order by r.requested_at
    limit 1
  `) as { id: string; dist: number }[];
  if (!candidate) return null;

  // El UPDATE bloquea la fila: si dos conductores lo reclaman a la vez, gana uno solo.
  const [claimed] = (await db()`
    with claimed as (
      update rides set offer_driver_id = ${driverId}, offer_expires_at = now() + ${`${OFFER_TTL_S} seconds`}::interval, updated_at = now()
      where id = ${candidate.id} and status = 'searching' and dispatch_mode = 'real'
        and (offer_expires_at is null or offer_expires_at <= now())
      returning id, offer_expires_at
    )
    insert into ride_offers (ride_id, driver_id, pickup_distance_m, expires_at)
    select id, ${driverId}, ${candidate.dist}, offer_expires_at from claimed
    on conflict (ride_id, driver_id) do update set status = 'offered', offered_at = now(), expires_at = excluded.expires_at
    returning ride_id, expires_at
  `) as { ride_id: string; expires_at: string }[];
  if (!claimed) return null;
  return { rideId: claimed.ride_id, expiresAt: claimed.expires_at, pickupDistanceM: candidate.dist };
}

/** Rechazo explícito: libera el pedido para el siguiente conductor. */
export async function rejectOffer(rideId: string, driverId: string) {
  await db().transaction((sql) => [
    sql`update ride_offers set status = 'rejected', responded_at = now()
        where ride_id = ${rideId} and driver_id = ${driverId} and status = 'offered'`,
    sql`update rides set offer_driver_id = null, offer_expires_at = null, updated_at = now()
        where id = ${rideId} and offer_driver_id = ${driverId} and status = 'searching'`,
  ]);
}
