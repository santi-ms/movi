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

  const route = await computeRoute(origin, destination);
  const types = (await db()`
    select id, name, tagline, seats, base_fare, per_km, per_min, min_fare, booking_fee
    from ride_types where city_id = ${city.id} and is_active order by sort
  `) as RideTypeRow[];

  const seed = hashString(`${origin.lat.toFixed(3)}${origin.lng.toFixed(3)}${Math.floor(Date.now() / 120_000)}`);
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
      dest_lat, dest_lng, dest_title, dest_address, distance_m, duration_s, polyline, prices, expires_at)
    values (${c.get("user")?.id ?? null}, ${city.id}, ${origin.lat}, ${origin.lng}, ${origin.title}, ${origin.address ?? null},
      ${destination.lat}, ${destination.lng}, ${destination.title}, ${destination.address ?? null},
      ${route.distanceM}, ${route.durationS}, ${route.polyline}, ${JSON.stringify(options)},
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
  });
});
