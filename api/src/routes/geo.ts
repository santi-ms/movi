import {providerQuota,clientIp} from '../services/usage.js';
import {displayLocation} from '../services/road-presentation.js';
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { env } from "../env.js";
import { notFound, parse } from "../lib/errors.js";
import { optionalAuth, type AppEnv } from "../middleware/auth.js";
import { resolveCity } from "../services/cities.js";
import { nearbyRealDrivers } from "../services/dispatch.js";
import { autocomplete, details, reverse } from "../services/places.js";
import { nearbyCars } from "../services/rides.js";

const point = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });

export const geo = new Hono<AppEnv>();
geo.use('/places/*',optionalAuth,async(c,next)=>{await providerQuota('maps',clientIp(n=>c.req.header(n)),c.get('user')?.id);await next();});

geo.get("/places/autocomplete", async (c) => {
  const q = parse(point.extend({ q: z.string().trim().min(2).max(120) }), c.req.query());
  return c.json({ results: await autocomplete(q.q, q) });
});

geo.get("/places/details", async (c) => {
  const { id } = parse(z.object({ id: z.string().min(3).max(400) }), c.req.query());
  const place = await details(id);
  if (!place) throw notFound("No encontramos esa dirección");
  return c.json({ place });
});

geo.get("/places/reverse", async (c) => {
  const p = parse(point, c.req.query());
  return c.json({ place: await reverse(p) });
});

geo.get("/cities/resolve", async (c) => {
  const p = parse(point, c.req.query());
  return c.json({ city: await resolveCity(p) });
});

geo.get("/drivers/nearby", optionalAuth, async (c) => {
  const p = parse(point, c.req.query());
  await providerQuota('roads',clientIp(n=>c.req.header(n)),null);
  const real = await nearbyRealDrivers(p, c.get('user')?.id ?? null);
  const simulated=env.simulatedDrivers?await Promise.all(nearbyCars(p).map(async d=>({...d,...await displayLocation(d,d.heading)}))):[];
  return c.json({ drivers: [...real, ...simulated] });
});

geo.post("/waitlist", optionalAuth, async (c) => {
  const body = parse(
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), cityName: z.string().max(80).optional(), phone: z.string().max(24).optional() }),
    await c.req.json(),
  );
  const user = c.get("user");
  await db()`insert into waitlist (user_id, phone, city_name, lat, lng)
    values (${user?.id ?? null}, ${user?.phone ?? body.phone ?? null}, ${body.cityName ?? null}, ${body.lat}, ${body.lng})`;
  return c.json({ ok: true }, 201);
});
