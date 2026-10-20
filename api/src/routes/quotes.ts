import {providerQuota,clientIp} from '../services/usage.js';
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { ApiError, parse } from "../lib/errors.js";
import { haversine, hashString } from "../lib/geo.js";
import { pickupEtaMinutes, priceFor, type RideTypeRow } from "../lib/pricing.js";
import { optionalAuth, type AppEnv } from "../middleware/auth.js";
import { resolveCity } from "../services/cities.js";
import { computeRoute } from "../services/routing.js";

export const stop = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  title: z.string().trim().min(1).max(160),
  address: z.string().trim().max(240).nullish(),
});

const QUOTE_TTL_MIN = 10;

export const quotes = new Hono<AppEnv>();

/** Cotización pública: se puede ver el precio sin tener cuenta (App Review 5.1.1). */
quotes.post("/", optionalAuth, async (c) => {
  const body = parse(z.object({ origin: stop, destination: stop }), await c.req.json());
  const { origin, destination } = body;

  const straight = haversine(origin, destination);
  if (straight < 150) throw new ApiError(422, "too_close", "El destino está demasiado cerca del punto de partida.");
  if (straight > 150_000) throw new ApiError(422, "too_far", "Por ahora hacemos viajes de hasta 150 km.");

  const city = await resolveCity(origin);
  if (!city) throw new ApiError(422, "out_of_coverage", "Todavía no llegamos a tu ciudad.");

  await providerQuota('maps',clientIp(n=>c.req.header(n)),c.get('user')?.id);
  const route = await computeRoute(origin, destination);
  const at = new Date().toISOString();
  const types = (await db()`
    select rt.id, rt.name, rt.tagline, rt.seats, v.base_fare, v.per_km, v.per_min, v.min_fare, v.booking_fee, v.id as version_id, v.effective_at, v.cancellation
    from ride_types rt join lateral(select * from tariff_versions tv where tv.city_id=rt.city_id and tv.ride_type=rt.id and tv.effective_at<=${at}::timestamptz order by tv.effective_at desc limit 1) v on true
    where rt.city_id = ${city.id} and rt.is_active order by rt.sort
  `) as (RideTypeRow & {version_id:string;effective_at:string;cancellation:unknown})[];

  const seed = hashString(`${origin.lat.toFixed(3)}${origin.lng.toFixed(3)}${Math.floor(Date.now() / 120_000)}`);
  if (!types.length) throw new ApiError(422,'tariff_unavailable','No hay tarifa vigente para esta zona.');
  const snapshots=Object.fromEntries(types.map(t=>[t.id,{versionId:t.version_id,effectiveAt:t.effective_at,baseFare:Number(t.base_fare),perKm:Number(t.per_km),perMin:Number(t.per_min),minFare:Number(t.min_fare),bookingFee:Number(t.booking_fee),roundingARS:50,cancellation:t.cancellation}]));
  const options = types.map((t, i) => ({
    rideType: t.id,
    name: t.name,
    tagline: t.tagline,
    seats: t.seats,
    price: priceFor(t, route.distanceM, route.durationS),
    pickupEtaMin: pickupEtaMinutes(t.id, seed + i),
  }));

  const [row] = (await db()`
    insert into quotes (user_id, city_id, origin_lat, origin_lng, origin_title, origin_address,
      dest_lat, dest_lng, dest_title, dest_address, distance_m, duration_s, polyline, prices, tariff_snapshots, expires_at)
    values (${c.get("user")?.id ?? null}, ${city.id}, ${origin.lat}, ${origin.lng}, ${origin.title}, ${origin.address ?? null},
      ${destination.lat}, ${destination.lng}, ${destination.title}, ${destination.address ?? null},
      ${route.distanceM}, ${route.durationS}, ${route.polyline}, ${JSON.stringify(options)}, ${JSON.stringify(snapshots)},
      now() + ${`${QUOTE_TTL_MIN} minutes`}::interval)
    returning id, expires_at
  `) as { id: string; expires_at: string }[];

  return c.json({
    id: row!.id,
    expiresAt: new Date(row!.expires_at).toISOString(),
    city,
    distanceM: route.distanceM,
    durationS: route.durationS,
    polyline: route.polyline,
    routeSource: route.source,
    currency: "ARS",
    options,
    tariffVersions: Object.fromEntries(types.map(t=>[t.id,t.version_id])),
  });
});
