import { db } from '../db.js';
import { env } from '../env.js';
import type { DriverAccount } from '../middleware/driverAuth.js';
import { encodePolyline } from '../lib/geo.js';
import { DISPATCH_LOCK, type OfferRef } from './dispatch.js';

export const REVIEW_PICKUP = { lat: -27.4862, lng: -55.1196 };
export const REVIEW_DESTINATION = { lat: -27.4931, lng: -55.1247 };
export function reviewRidesEnabled(account: Pick<DriverAccount, 'isReview' | 'phone'>) {
  return env.mode === 'demo' && env.demoReviewRides && account.isReview &&
    account.phone === env.reviewDriverPhone && env.demoPhones.includes(account.phone);
}

/** Replaces only the private review account's GPS; never relaxes arrival checks. */
export async function reviewLocation(account: DriverAccount, actual: { lat: number; lng: number }) {
  if (!reviewRidesEnabled(account)) return actual;
  const [ride] = await db()`select status from rides where review_driver_account_id=${account.id}
    and driver_id=${account.driverId} and status in ('accepted','arrived','in_progress') limit 1`;
  return ride?.status === 'in_progress' ? REVIEW_DESTINATION : REVIEW_PICKUP;
}

/** Only on explicit connect. Serializes reconnects with dispatch/logout/deletion. */
export async function ensureReviewRide(account: DriverAccount, sessionId: string) {
  if (!reviewRidesEnabled(account) || !account.driverId) return;
  const polyline = encodePolyline([REVIEW_PICKUP, REVIEW_DESTINATION]);
  await db().transaction(q => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`insert into rides(review_driver_account_id, city_id,ride_type,dispatch_mode,
      origin_lat,origin_lng,origin_title,origin_address,dest_lat,dest_lng,dest_title,dest_address,
      distance_m,duration_s,route_polyline,price_estimate,payment_method,pin_code,note)
    select a.id,'obera',d.ride_type,'real',${REVIEW_PICKUP.lat},${REVIEW_PICKUP.lng},
      'Plaza San Martín · DEMO','Oberá · recorrido simulado',${REVIEW_DESTINATION.lat},${REVIEW_DESTINATION.lng},
      'Destino de revisión · DEMO','Oberá · recorrido simulado',1100,240,${polyline},1200,'cash',${env.reviewRidePin},
      'Pasajero ficticio. Recorrido y cobro simulados; no hay traslado ni dinero real.'
    from driver_accounts a join drivers d on d.id=a.driver_id join driver_sessions s on s.account_id=a.id
    where a.id=${account.id} and a.is_review and a.phone=${env.reviewDriverPhone} and a.status='approved'
      and d.id=${account.driverId} and d.is_online and s.id=${sessionId}
      and s.revoked_at is null and s.expires_at>clock_timestamp()
      and not exists(select 1 from rides r where
        (r.review_driver_account_id=a.id or r.driver_id=d.id) and
        (r.status in ('searching','accepted','arrived','in_progress') or (r.status='completed' and r.payment_status='pending')))`
  ]);
}

/** null means normal dispatch; {offer:null} means private reviewer without an offer. */
export async function reviewOffer(driverId: string): Promise<{ offer: OfferRef | null } | null> {
  if (env.mode !== 'demo' || !env.demoReviewRides) return null;
  const [account] = await db()`select is_review,phone from driver_accounts where driver_id=${driverId}`;
  if (!account || !reviewRidesEnabled({isReview:account.is_review as boolean,phone:account.phone as string})) return null;
  const result = await db().transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`with candidate as (
      select r.id from rides r join driver_accounts a on a.id=r.review_driver_account_id
      join drivers d on d.id=a.driver_id
      where a.driver_id=${driverId} and a.is_review and a.phone=${env.reviewDriverPhone}
        and a.status='approved' and d.is_online and not d.is_simulated
        and d.location_at>clock_timestamp()-interval '45 seconds'
        and d.app_seen_at>clock_timestamp()-interval '30 seconds'
        and not exists(select 1 from rides active where active.driver_id=d.id and active.status in ('accepted','arrived','in_progress'))
        and r.status='searching' order by r.requested_at limit 1
    ), claimed as (
      update rides r set offer_driver_id=${driverId},
        offer_expires_at=case when r.offer_expires_at>clock_timestamp() then r.offer_expires_at else clock_timestamp()+interval '20 seconds' end,
        requested_at=now(),updated_at=now() from candidate c where r.id=c.id returning r.id,r.offer_expires_at
    ) insert into ride_offers(ride_id,driver_id,pickup_distance_m,expires_at)
      select id,${driverId},0,offer_expires_at from claimed
      on conflict(ride_id,driver_id) do update set expires_at=excluded.expires_at,status='offered',responded_at=null
      returning ride_id,expires_at`
  ]);
  const row=result[1]?.[0];
  return {offer:row?{rideId:row.ride_id as string,expiresAt:row.expires_at as string,pickupDistanceM:0}:null};
}
