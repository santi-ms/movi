import {displayLocation} from './road-presentation.js';
import { db, toIso, toNumber } from "../db.js";
import { env } from "../env.js";
import { decodePolyline, hashString, offset, pointAlong, remainingAlong, seeded, type LatLng } from "../lib/geo.js";
import { hasAvailableDriver, REAL_SEARCH_TIMEOUT_S } from "./dispatch.js";
import { computeRoute } from "./routing.js";

export type RideStatus = "searching" | "accepted" | "arrived" | "in_progress" | "completed" | "canceled" | "no_drivers";
export const ACTIVE_STATUSES: RideStatus[] = ["searching", "accepted", "arrived", "in_progress"];

export type RideRow = {
  id: string;
  rider_id: string | null;
  review_driver_account_id: string | null;
  dispatch_requested_at: string | Date | null;
  driver_id: string | null;
  city_id: string;
  ride_type: string;
  status: RideStatus;
  origin_lat: number;
  origin_lng: number;
  origin_title: string;
  origin_address: string | null;
  dest_lat: number;
  dest_lng: number;
  dest_title: string;
  dest_address: string | null;
  distance_m: number;
  duration_s: number;
  route_polyline: string;
  approach_polyline: string | null;
  approach_distance_m: number | null;
  approach_duration_s: number | null;
  price_estimate: string;
  final_price: string | null;
  tip: string;
  currency: string;
  payment_method: "cash" | "mercadopago";
  payment_status: "pending" | "paid" | "failed" | "refunded" | "charged_back" | "refunded" | "charged_back";
  note: string | null;
  pin_code: string;
  pin_attempts: number;
  sim_time_scale: string;
  dispatch_mode: "sim" | "real";
  offer_driver_id: string | null;
  offer_expires_at: string | Date | null;
  paid_at: string | Date | null;
  paid_amount: string | null;
  match_at: string | Date | null;
  requested_at: string | Date;
  accepted_at: string | Date | null;
  arrived_at: string | Date | null;
  started_at: string | Date | null;
  completed_at: string | Date | null;
  canceled_at: string | Date | null;
  canceled_by: string | null;
  cancel_reason: string | null;
  rating: number | null;
  rating_tags: string[] | null;
  rating_comment: string | null;
  // Columnas del conductor (left join)
  d_first_name: string | null;
  d_last_name: string | null;
  d_rating: string | null;
  d_trips_count: number | null;
  d_vehicle_make: string | null;
  d_vehicle_model: string | null;
  d_vehicle_color: string | null;
  d_vehicle_color_hex: string | null;
  d_plate: string | null;
  d_is_simulated: boolean | null;
  d_last_lat: number | null;
  d_last_lng: number | null;
  d_last_heading: number | null;
  d_last_speed?: number | null;
  d_location_at: string | Date | null;
  // Columnas del pasajero (solo las ve el conductor durante el viaje)
  u_first_name: string | null;
  u_last_name: string | null;
  u_rating: string | null;
  u_phone: string | null;
  ride_type_name: string | null;
};

/** Cuánto espera el conductor simulado en la puerta antes de arrancar el viaje. */
const SIM_PICKUP_WAIT_S = 20;
/** Si nadie toma el viaje en este tiempo, se marca "sin conductores". */
const SEARCH_TIMEOUT_S = 60;
/** Despacho real: si tras esta espera no queda ningún conductor real libre, sigue el simulador. */
const REAL_FALLBACK_AFTER_S = 3;

const ms = (v: string | Date | null) => (v ? new Date(v).getTime() : 0);

export async function loadRide(id: string): Promise<RideRow | null> {
  const rows = (await db()`
    select r.*,
      d.first_name as d_first_name, d.last_name as d_last_name, d.rating as d_rating,
      d.trips_count as d_trips_count, d.vehicle_make as d_vehicle_make, d.vehicle_model as d_vehicle_model,
      d.vehicle_color as d_vehicle_color, d.vehicle_color_hex as d_vehicle_color_hex, d.plate as d_plate,
      d.is_simulated as d_is_simulated, d.last_lat as d_last_lat, d.last_lng as d_last_lng,
      d.last_heading as d_last_heading, d.last_speed as d_last_speed, d.location_at as d_location_at,
      case when r.review_driver_account_id is not null then 'Pasajero demo' else u.first_name end as u_first_name,
      u.last_name as u_last_name, u.rating as u_rating, u.phone as u_phone,
      rt.name as ride_type_name
    from rides r
    left join drivers d on d.id = r.driver_id
    left join users u on u.id = r.rider_id
    left join ride_types rt on rt.city_id = r.city_id and rt.id = r.ride_type
    where r.id = ${id}
  `) as RideRow[];
  return rows[0] ?? null;
}

/**
 * Avanza el viaje en el tiempo para los conductores simulados. Es una función
 * pura del reloj: no hace falta ningún proceso de fondo, cada lectura calcula el
 * estado actual y persiste las transiciones (idempotente gracias al WHERE status).
 */
export async function advanceSimulation(ride: RideRow): Promise<RideRow> {
  // Con conductor real, el viaje lo mueven los endpoints de /v1/driver.
  if (ride.dispatch_mode === "real") return advanceRealSearch(ride);
  if (ride.driver_id && ride.d_is_simulated === false) return ride;
  const scale = Number(ride.sim_time_scale) || 1;
  const now = Date.now();
  let changed = false;

  if (ride.status === "searching") {
    const matchAt = ms(ride.match_at);
    if (matchAt && now >= matchAt) {
      changed = await assignSimulatedDriver(ride, new Date(matchAt));
    }
    if (!changed && now - Math.max(ms(ride.requested_at), matchAt) > SEARCH_TIMEOUT_S * 1000) {
      await db()`update rides set status = 'no_drivers', updated_at = now() where id = ${ride.id} and status = 'searching'`;
      changed = true;
    }
    if (changed) {
      const fresh = await loadRide(ride.id);
      if (!fresh) return ride;
      ride = fresh;
      changed = false;
    }
  }

  if (ride.status === "accepted" && ride.approach_duration_s !== null) {
    const arrivedAt = ms(ride.accepted_at) + (ride.approach_duration_s * 1000) / scale;
    if (now >= arrivedAt) {
      await db()`update rides set status = 'arrived', arrived_at = ${new Date(arrivedAt)}, updated_at = now()
        where id = ${ride.id} and status = 'accepted'`;
      ride = { ...ride, status: "arrived", arrived_at: new Date(arrivedAt) };
      changed = true;
    }
  }

  if (ride.status === "arrived") {
    const startedAt = ms(ride.arrived_at) + SIM_PICKUP_WAIT_S * 1000;
    if (now >= startedAt) {
      await db()`update rides set status = 'in_progress', started_at = ${new Date(startedAt)}, updated_at = now()
        where id = ${ride.id} and status = 'arrived'`;
      ride = { ...ride, status: "in_progress", started_at: new Date(startedAt) };
      changed = true;
    }
  }

  if (ride.status === "in_progress") {
    const completedAt = ms(ride.started_at) + (ride.duration_s * 1000) / scale;
    if (now >= completedAt) {
      await db()`update rides set status = 'completed', completed_at = ${new Date(completedAt)},
          final_price = price_estimate, updated_at = now()
        where id = ${ride.id} and status = 'in_progress'`;
      ride = { ...ride, status: "completed", completed_at: new Date(completedAt), final_price: ride.price_estimate };
      changed = true;
    }
  }

  return changed ? ((await loadRide(ride.id)) ?? ride) : ride;
}

/**
 * Búsqueda con conductores reales. Mientras haya una oferta esperando respuesta no
 * hace nada; si ya no queda ningún conductor real libre (o se agotó el tiempo),
 * pasa el pedido al simulador si está activo, o lo marca "sin conductores".
 */
async function advanceRealSearch(ride: RideRow): Promise<RideRow> {
  if (ride.status !== "searching") return ride;
  const now = Date.now();
  if (ms(ride.offer_expires_at) > now) return ride;

  const age = now - ms(ride.dispatch_requested_at??ride.requested_at);
  const timedOut = age > REAL_SEARCH_TIMEOUT_S * 1000;
  const noOneLeft =
    !timedOut &&
    age > REAL_FALLBACK_AFTER_S * 1000 &&
    !(await hasAvailableDriver(ride.ride_type, { lat: ride.origin_lat, lng: ride.origin_lng }, ride.id, ride.rider_id));

  if (env.simulatedDrivers && (timedOut || noOneLeft)) {
    const moved = (await db()`
      update rides set dispatch_mode = 'sim', match_at = now(), sim_time_scale = ${env.simTimeScale}, updated_at = now()
      where id = ${ride.id} and status = 'searching' and dispatch_mode = 'real'
        and coalesce(dispatch_requested_at,requested_at)<=clock_timestamp()-interval '3 seconds'
        and (offer_expires_at is null or offer_expires_at <= now())
      returning id
    `) as { id: string }[];
    const fresh = await loadRide(ride.id);
    if (!fresh) return ride;
    return moved.length ? advanceSimulation(fresh) : fresh;
  }
  if (timedOut) {
    await db()`update rides set status = 'no_drivers', offer_driver_id = null, offer_expires_at = null, updated_at = now()
      where id = ${ride.id} and status = 'searching' and (offer_expires_at is null or offer_expires_at <= now())
        and coalesce(dispatch_requested_at,requested_at)<=clock_timestamp()-interval '120 seconds'`;
    return (await loadRide(ride.id)) ?? ride;
  }
  return ride;
}

async function assignSimulatedDriver(ride: RideRow, matchAt: Date) {
  const drivers = (await db()`
    select id, first_name from drivers
    where ride_type = ${ride.ride_type} and is_simulated
      and (city_id is null or city_id = ${ride.city_id})
  `) as { id: string; first_name: string }[];
  if (drivers.length === 0) return false;

  const rand = seeded(hashString(ride.id));
  const driver = drivers[Math.floor(rand() * drivers.length)]!;
  const origin: LatLng = { lat: ride.origin_lat, lng: ride.origin_lng };
  const distance = ride.ride_type === "moto" ? 500 + rand() * 700 : 700 + rand() * 1100;
  const start = offset(origin, distance, rand() * 360);
  const approach = await computeRoute(start, origin);

  const updated = (await db()`
    update rides set status = 'accepted', driver_id = ${driver.id}, accepted_at = ${matchAt},
      approach_polyline = ${approach.polyline}, approach_distance_m = ${approach.distanceM},
      approach_duration_s = ${Math.max(60, approach.durationS)}, updated_at = now()
    where id = ${ride.id} and status = 'searching'
    returning id
  `) as { id: string }[];
  if (updated.length === 0) return false;

  const greetAt = new Date(matchAt.getTime() + 2000);
  await db()`insert into ride_messages (ride_id, sender, body, created_at)
    values (${ride.id}, 'driver', ${`¡Hola! Soy ${driver.first_name}, ya voy en camino 🚗`}, ${greetAt})`;
  return true;
}

type Live = { location: (LatLng & { heading: number }) | null; etaS: number | null; progress: number | null };

/** Tramo recorrido por un conductor real: sale de su última ubicación reportada. */
function realLiveState(ride: RideRow): Live {
  const location =
    ride.d_last_lat !== null && ride.d_last_lng !== null
      ? { lat: ride.d_last_lat, lng: ride.d_last_lng, heading: ride.d_last_heading ?? 0 }
      : null;
  const origin = { lat: ride.origin_lat, lng: ride.origin_lng };
  const leg = (polyline: string | null, target: LatLng, distanceM: number | null, durationS: number | null): Live => {
    if (!location) return { location: null, etaS: durationS, progress: 0 };
    const path = polyline ? decodePolyline(polyline) : [location, target];
    const { remainingM, totalM } = remainingAlong(path, location);
    const speed = distanceM && durationS ? distanceM / durationS : 25 / 3.6;
    return {
      location,
      etaS: Math.max(0, Math.round(remainingM / speed)),
      progress: totalM > 0 ? 1 - remainingM / totalM : 0,
    };
  };

  if (ride.status === "accepted") {
    return leg(ride.approach_polyline, origin, ride.approach_distance_m, ride.approach_duration_s);
  }
  if (ride.status === "arrived") return { location: location ?? { ...origin, heading: 0 }, etaS: 0, progress: 1 };
  if (ride.status === "in_progress") {
    return leg(ride.route_polyline, { lat: ride.dest_lat, lng: ride.dest_lng }, ride.distance_m, ride.duration_s);
  }
  return { location: null, etaS: null, progress: null };
}

/** Posición en vivo del conductor y segundos restantes del tramo actual. */
export function liveState(ride: RideRow): Live {
  if (ride.dispatch_mode === "real" && ride.driver_id) return realLiveState(ride);
  const scale = Number(ride.sim_time_scale) || 1;
  const now = Date.now();

  if (ride.status === "accepted" && ride.approach_polyline && ride.approach_duration_s) {
    const total = (ride.approach_duration_s * 1000) / scale;
    const elapsed = now - ms(ride.accepted_at);
    const path = decodePolyline(ride.approach_polyline);
    const { point, heading } = pointAlong(path, elapsed / total);
    return { location: { ...point, heading }, etaS: Math.max(0, Math.round((total - elapsed) / 1000)), progress: elapsed / total };
  }
  if (ride.status === "arrived") {
    return { location: { lat: ride.origin_lat, lng: ride.origin_lng, heading: 0 }, etaS: 0, progress: 1 };
  }
  if (ride.status === "in_progress") {
    const total = (ride.duration_s * 1000) / scale;
    const elapsed = now - ms(ride.started_at);
    const path = decodePolyline(ride.route_polyline);
    const { point, heading } = pointAlong(path, elapsed / total);
    return { location: { ...point, heading }, etaS: Math.max(0, Math.round((total - elapsed) / 1000)), progress: elapsed / total };
  }
  return { location: null, etaS: null, progress: null };
}

export async function toRideDto(ride: RideRow) {
  const live = liveState(ride);
  const showPin = ride.status === "accepted" || ride.status === "arrived";
  return {
    id: ride.id,
    status: ride.status,
    rideType: ride.ride_type,
    rideTypeName: ride.ride_type_name ?? ride.ride_type,
    origin: { lat: ride.origin_lat, lng: ride.origin_lng, title: ride.origin_title, address: ride.origin_address },
    destination: { lat: ride.dest_lat, lng: ride.dest_lng, title: ride.dest_title, address: ride.dest_address },
    distanceM: ride.distance_m,
    durationS: ride.duration_s,
    polyline: ride.route_polyline,
    approachPolyline: ride.approach_polyline,
    priceEstimate: Number(ride.price_estimate),
    finalPrice: toNumber(ride.final_price),
    tip: Number(ride.tip),
    currency: ride.currency,
    paymentMethod: ride.payment_method,
    paymentStatus: ride.payment_status,
    note: ride.note,
    pin: showPin ? ride.pin_code : null,
    driver: ride.driver_id
      ? {
          id: ride.driver_id,
          firstName: ride.d_first_name ?? "",
          lastName: ride.d_last_name ?? "",
          rating: Number(ride.d_rating ?? 5),
          tripsCount: ride.d_trips_count ?? 0,
          vehicle: {
            make: ride.d_vehicle_make ?? "",
            model: ride.d_vehicle_model ?? "",
            color: ride.d_vehicle_color ?? "",
            colorHex: ride.d_vehicle_color_hex ?? "#9CA3AF",
            plate: ride.d_plate ?? "",
          },
        }
      : null,
    driverLocation: live.location ? await displayLocation(live.location,ride.d_last_heading??live.location.heading,ride.d_last_speed) : null,
    etaS: live.etaS,
    progress: live.progress === null ? null : Math.min(1, Math.max(0, live.progress)),
    requestedAt: toIso(ride.requested_at),
    acceptedAt: toIso(ride.accepted_at),
    arrivedAt: toIso(ride.arrived_at),
    startedAt: toIso(ride.started_at),
    completedAt: toIso(ride.completed_at),
    canceledAt: toIso(ride.canceled_at),
    canceledBy: ride.canceled_by,
    cancelReason: ride.cancel_reason,
    rating: ride.rating,
    ratingTags: ride.rating_tags ?? [],
    ratingComment: ride.rating_comment,
    serverTime: new Date().toISOString(),
  };
}

export type RideDto = ReturnType<typeof toRideDto>;

/** Autos simulados alrededor de un punto: se mueven en círculos suaves entre lecturas. */
export function nearbyCars(center: LatLng) {
  const cell = `${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
  const rand = seeded(hashString(cell));
  const t = Date.now() / 1000;
  const types = ["auto", "auto", "moto", "remis", "auto", "moto", "xl", "auto"];
  return types.map((rideType, i) => {
    const base = offset(center, 250 + rand() * 1100, rand() * 360);
    const radius = 90 + rand() * 160;
    const speed = (0.015 + rand() * 0.02) * (rand() > 0.5 ? 1 : -1);
    const angle = rand() * 360 + t * speed * 57.3;
    const point = offset(base, radius, angle);
    const heading = (angle + (speed > 0 ? 90 : -90) + 360) % 360;
    return { id: `sim-${cell}-${i}`, rideType, lat: point.lat, lng: point.lng, heading };
  });
}
