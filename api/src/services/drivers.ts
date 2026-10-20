import { db, toIso } from "../db.js";
import { env } from "../env.js";
import type { DriverAccount } from "../middleware/driverAuth.js";
import { currentOrNewOffer, OFFER_TTL_S, type OfferRef } from "./dispatch.js";
import { liveState, loadRide, type RideRow } from "./rides.js";

export const DRIVER_ACTIVE = ["accepted", "arrived", "in_progress"] as const;
export const PIN_MAX_ATTEMPTS = 6;
/** Zona horaria para "ganancias de hoy" (toda Argentina usa la misma). */
export const AR_TZ = "America/Argentina/Buenos_Aires";

export type DriverRow = {
  id: string;
  city_id: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  rating: string;
  trips_count: number;
  ride_type: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_color: string;
  vehicle_color_hex: string;
  plate: string;
  is_online: boolean;
  online_since: string | Date | null;
  last_lat: number | null;
  last_lng: number | null;
  last_heading: number | null;
  location_at: string | Date | null;
};

export async function loadDriver(id: string): Promise<DriverRow | null> {
  const rows = (await db()`select * from drivers where id = ${id} and not is_simulated`) as DriverRow[];
  return rows[0] ?? null;
}

/** `demo: true` solo en el entorno demo y para la cuenta de revisión: la app muestra que el pedido y la ubicación son simulados. */
export const toAccountDto = (a: DriverAccount) => ({
  id: a.id,
  phone: a.phone,
  status: a.status,
  createdAt: a.createdAt,
  ...(a.reviewReasonCode?{reviewDecision:{code:a.reviewReasonCode,text:a.reviewReasonText??null,at:a.reviewedAt??null}}:{}),
  ...(env.mode === "demo" && a.isReview ? { demo: true as const } : {}),
});

export function toDriverDto(d: DriverRow) {
  return {
    id: d.id,
    firstName: d.first_name,
    lastName: d.last_name,
    rating: Number(d.rating),
    tripsCount: d.trips_count,
    rideType: d.ride_type,
    cityId: d.city_id,
    vehicle: { make: d.vehicle_make, model: d.vehicle_model, color: d.vehicle_color, colorHex: d.vehicle_color_hex, plate: d.plate },
    // Celular de contacto que dio el conductor (o el de su cuenta): sirve para que la operación lo llame al revisar su cuenta
    contactPhone: d.phone,
  };
}

const stop = (lat: number, lng: number, title: string, address: string | null) => ({ lat, lng, title, address });

/** Viaje visto por el conductor: nunca incluye el PIN (lo dice el pasajero al subir). */
export function toDriverRideDto(ride: RideRow) {
  const live = liveState(ride);
  const active = (DRIVER_ACTIVE as readonly string[]).includes(ride.status);
  return {
    id: ride.id,
    status: ride.status,
    rideType: ride.ride_type,
    rideTypeName: ride.ride_type_name ?? ride.ride_type,
    origin: stop(ride.origin_lat, ride.origin_lng, ride.origin_title, ride.origin_address),
    destination: stop(ride.dest_lat, ride.dest_lng, ride.dest_title, ride.dest_address),
    distanceM: ride.distance_m,
    durationS: ride.duration_s,
    polyline: ride.route_polyline,
    approachPolyline: ride.approach_polyline,
    approachDistanceM: ride.approach_distance_m,
    approachDurationS: ride.approach_duration_s,
    price: Number(ride.final_price ?? ride.price_estimate),
    tip: Number(ride.tip),
    currency: ride.currency,
    paymentMethod: ride.payment_method,
    paymentStatus: ride.payment_status,
    note: ride.note,
    rider: {
      firstName: ride.u_first_name ?? "Pasajero",
      lastInitial: ride.u_last_name ? `${ride.u_last_name.trim()[0] ?? ""}.` : "",
      rating: Number(ride.u_rating ?? 5),
      // El celular del pasajero solo se comparte mientras el viaje está activo.
      phone: active ? ride.u_phone : null,
    },
    etaS: live.etaS,
    progress: live.progress === null ? null : Math.min(1, Math.max(0, live.progress)),
    pinAttemptsLeft: Math.max(0, PIN_MAX_ATTEMPTS - ride.pin_attempts),
    acceptedAt: toIso(ride.accepted_at),
    arrivedAt: toIso(ride.arrived_at),
    startedAt: toIso(ride.started_at),
    completedAt: toIso(ride.completed_at),
    canceledAt: toIso(ride.canceled_at),
    canceledBy: ride.canceled_by,
    cancelReason: ride.cancel_reason,
    paidAt: toIso(ride.paid_at),
    paidAmount: ride.paid_amount === null ? null : Number(ride.paid_amount),
    rating: ride.rating,
    serverTime: new Date().toISOString(),
  };
}

export type DriverRideDto = ReturnType<typeof toDriverRideDto>;

/** Pedido entrante: lo justo para decidir en segundos si conviene. */
export function toOfferDto(ride: RideRow, ref: OfferRef) {
  // Estimación sin consultar rutas (se pide en cada consulta): calles ~30% más largas, 25 km/h.
  const pickupEtaS = Math.max(60, Math.round((ref.pickupDistanceM * 1.3) / (25 / 3.6)));
  return {
    rideId: ride.id,
    rideType: ride.ride_type,
    rideTypeName: ride.ride_type_name ?? ride.ride_type,
    origin: stop(ride.origin_lat, ride.origin_lng, ride.origin_title, ride.origin_address),
    destination: stop(ride.dest_lat, ride.dest_lng, ride.dest_title, ride.dest_address),
    distanceM: ride.distance_m,
    durationS: ride.duration_s,
    polyline: ride.route_polyline,
    price: Number(ride.price_estimate),
    currency: ride.currency,
    paymentMethod: ride.payment_method,
    note: ride.note,
    rider: { firstName: ride.u_first_name ?? "Pasajero", rating: Number(ride.u_rating ?? 5) },
    pickupDistanceM: ref.pickupDistanceM,
    pickupEtaS,
    expiresAt: new Date(ref.expiresAt).toISOString(),
    ttlS: OFFER_TTL_S,
    serverTime: new Date().toISOString(),
  };
}

export type OfferDto = ReturnType<typeof toOfferDto>;

/**
 * Todo lo que la app necesita en cada consulta (cada pocos segundos): si está en
 * línea, el viaje en curso, el pedido entrante y un viaje en efectivo sin cobrar.
 */
export async function driverState(driverId: string) {
  const driver = await loadDriver(driverId);
  if (!driver) return null;

  const [active] = (await db()`
    select id from rides where driver_id = ${driverId} and dispatch_mode = 'real'
      and status in ('accepted', 'arrived', 'in_progress')
    limit 1
  `) as { id: string }[];
  const activeRide = active ? await loadRide(active.id) : null;

  let offer: OfferDto | null = null;
  if (!activeRide && driver.is_online) {
    const ref = await currentOrNewOffer(driverId);
    const offered = ref ? await loadRide(ref.rideId) : null;
    if (ref && offered) offer = toOfferDto(offered, ref);
  }

  // Viaje en efectivo terminado hace poco y todavía sin marcar como cobrado.
  const [unpaid] = activeRide
    ? []
    : ((await db()`
        select id from rides where driver_id = ${driverId} and status = 'completed' and payment_method = 'cash'
          and payment_status = 'pending' and completed_at > now() - interval '3 hours'
        order by completed_at desc limit 1
      `) as { id: string }[]);
  const toCollect = unpaid ? await loadRide(unpaid.id) : null;

  return {
    online: driver.is_online,
    onlineSince: toIso(driver.online_since),
    location:
      driver.last_lat !== null && driver.last_lng !== null
        ? { lat: driver.last_lat, lng: driver.last_lng, heading: driver.last_heading ?? 0, at: toIso(driver.location_at) }
        : null,
    ride: activeRide ? toDriverRideDto(activeRide) : null,
    offer,
    toCollect: toCollect ? toDriverRideDto(toCollect) : null,
    serverTime: new Date().toISOString(),
  };
}

export type DriverState = NonNullable<Awaited<ReturnType<typeof driverState>>>;

/** Fecha de hoy en Argentina (AAAA-MM-DD). */
export const todayInAr = () => new Intl.DateTimeFormat("en-CA", { timeZone: AR_TZ }).format(new Date());

export async function earningsFor(driverId: string, day: string) {
  const rows = (await db()`
    select id, origin_title, dest_title, final_price, price_estimate, tip, payment_method, payment_status,
      distance_m, started_at, completed_at, rating, paid_amount
    from rides
    where driver_id = ${driverId} and status = 'completed'
      and completed_at >= (${day}::date)::timestamp at time zone ${AR_TZ}
      and completed_at < (${day}::date + 1)::timestamp at time zone ${AR_TZ}
    order by completed_at desc
  `) as {
    id: string;
    origin_title: string;
    dest_title: string;
    final_price: string | null;
    price_estimate: string;
    tip: string;
    payment_method: "cash" | "mercadopago";
    payment_status: string;
    distance_m: number;
    started_at: string | null;
    completed_at: string;
    rating: number | null;
    paid_amount: string | null;
  }[];

  const rides = rows.map((r) => {
    const fare = Number(r.final_price ?? r.price_estimate);
    const tip = Number(r.tip);
    return {
      id: r.id,
      originTitle: r.origin_title,
      destinationTitle: r.dest_title,
      fare,
      tip,
      total: Math.round(fare * 100 + tip * 100) / 100,
      paidAmount: r.paid_amount === null ? null : Number(r.paid_amount),
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      distanceM: r.distance_m,
      durationS: r.started_at ? Math.round((new Date(r.completed_at).getTime() - new Date(r.started_at).getTime()) / 1000) : 0,
      completedAt: new Date(r.completed_at).toISOString(),
      rating: r.rating,
    };
  });
  const sum = (pick: (r: (typeof rides)[number]) => number) => rides.reduce((acc, r) => acc + Math.round(pick(r) * 100), 0) / 100;
  return {
    date: day,
    totals: {
      total: sum((r) => r.total),
      fares: sum((r) => r.fare),
      tips: sum((r) => r.tip),
      collected: sum((r) => r.paidAmount ?? 0),
      outstanding: sum((r) => ['refunded','charged_back'].includes(r.paymentStatus)||r.paymentStatus === 'paid' && r.paidAmount === null ? 0 : Math.max(0, r.total - (r.paidAmount ?? 0))),
      reversed: sum(r=>['refunded','charged_back'].includes(r.paymentStatus)?r.total:0),
      unreconciledPaidTrips: rides.filter((r) => r.paymentStatus === 'paid' && r.paidAmount === null).length,
      cash: sum((r) => (r.paymentMethod === "cash" ? r.total : 0)),
      mercadopago: sum((r) => (r.paymentMethod === "mercadopago" ? r.total : 0)),
      trips: rides.length,
      distanceM: sum((r) => r.distanceM),
      durationS: sum((r) => r.durationS),
    },
    rides,
  };
}

