import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { env } from "../env.js";
import { pinCode } from "../lib/crypto.js";
import { ApiError, badRequest, conflict, notFound, parse, unauthorized } from "../lib/errors.js";
import { currentUser, requireAuth, type AppEnv } from "../middleware/auth.js";
import { DISPATCH_LOCK,hasAvailableDriver } from "../services/dispatch.js";
import { ACTIVE_STATUSES, advanceSimulation, loadRide, toRideDto, type RideRow } from "../services/rides.js";
import { checkoutFor } from '../services/checkout.js';
import { createReport, reportSchema } from '../services/reports.js';
import { blockPair } from '../services/blocks.js';

export const rides = new Hono<AppEnv>();
rides.use(requireAuth);

async function ownedRide(id: string, userId: string): Promise<RideRow> {
  if (!z.uuid().safeParse(id).success) throw notFound("Viaje no encontrado");
  const ride = await loadRide(id);
  if (!ride || ride.rider_id !== userId) throw notFound("Viaje no encontrado");
  return ride;
}

rides.post("/", async (c) => {
  const user = currentUser(c);
  const body = parse(
    z.object({
      quoteId: z.uuid(),
      rideType: z.enum(["moto", "auto", "remis", "xl"]),
      paymentMethod: z.enum(["cash", "mercadopago"]),
      note: z.string().trim().max(140).optional(),
    }),
    await c.req.json(),
  );

  const [quote] = (await db()`select * from quotes where id = ${body.quoteId}`) as Record<string, unknown>[];
  if (!quote || (quote.user_id !== null && quote.user_id !== user.id)) throw notFound("La cotización no existe");
  const [previous] = await db()`select id from rides where rider_id = ${user.id} and quote_id = ${body.quoteId}`;
  if (previous) {
    const ride = (await loadRide(previous.id as string))!;
    if (ride.ride_type !== body.rideType || ride.payment_method !== body.paymentMethod || (ride.note ?? '') !== (body.note || '')) {
      throw conflict('Esa cotización ya se usó con otro pedido.', 'idempotency_conflict');
    }
    return c.json({ ride: await toRideDto(ride) },201);
  }
  if (!previous && new Date(quote.expires_at as string).getTime() < Date.now()) {
    throw new ApiError(422, "quote_expired", "El precio venció. Volvé a cotizar.");
  }
  const option = (quote.prices as { rideType: string; price: number }[]).find((o) => o.rideType === body.rideType);
  if (!option) throw badRequest("Ese tipo de viaje no está disponible acá.");

  // Si hay conductores reales libres cerca, el pedido es para ellos (app MOVI Conductor).
  // Si no, y el simulador está activo, uno simulado lo "encuentra" entre 4 y 9 segundos después.
  const origin = { lat: quote.origin_lat as number, lng: quote.origin_lng as number };
  if (body.paymentMethod === 'mercadopago' && env.mpAppId && env.mpClientSecret && !env.simulatedDrivers && !(await hasAvailableDriver(body.rideType, origin, null, user.id, 'mercadopago'))) {
    throw conflict('No hay conductores con Mercado Pago cerca ahora. Probá en unos minutos o pagá en efectivo.', 'no_mp_drivers');
  }
  const real = !env.simulatedDrivers || (await hasAvailableDriver(body.rideType, origin, null, user.id));
  const matchDelayMs = 4000 + Math.floor(Math.random() * 5000);
  try {
    const [row] = (await db()`
      insert into rides (rider_id, city_id, quote_id, ride_type, origin_lat, origin_lng, origin_title, origin_address,
        dest_lat, dest_lng, dest_title, dest_address, distance_m, duration_s, route_polyline, price_estimate,
        payment_method, note, pin_code, dispatch_mode, sim_time_scale, match_at)
      select ${user.id}, ${quote.city_id as string}, ${body.quoteId}, ${body.rideType},
        ${origin.lat}, ${origin.lng}, ${quote.origin_title as string}, ${(quote.origin_address as string) ?? null},
        ${quote.dest_lat as number}, ${quote.dest_lng as number}, ${quote.dest_title as string}, ${(quote.dest_address as string) ?? null},
        ${quote.distance_m as number}, ${quote.duration_s as number}, ${quote.polyline as string}, ${option.price},
        ${body.paymentMethod}, ${body.note || null}, ${pinCode()}, ${real ? "real" : "sim"}, ${real ? 1 : env.simTimeScale},
        ${real ? null : new Date(Date.now() + matchDelayMs)}
      from quotes q where q.id = ${body.quoteId} and q.expires_at > clock_timestamp()
      on conflict (rider_id, quote_id) where rider_id is not null and quote_id is not null
        do update set id = rides.id
      returning id
    `) as { id: string }[];
    const [concurrent] = row ? [] : await db()`select id from rides where rider_id = ${user.id} and quote_id = ${body.quoteId}`;
    const id = row?.id ?? concurrent?.id;
    if (!id) {
      if(!(await db()`select id from users where id=${user.id}`).length) throw unauthorized();
      throw new ApiError(422,'quote_expired','El precio venció. Volvé a cotizar.');
    }
    const ride = await loadRide(id as string);
    if (ride!.ride_type !== body.rideType || ride!.payment_method !== body.paymentMethod || (ride!.note ?? '') !== (body.note || '')) {
      throw conflict('Esa cotización ya se usó con otro pedido.', 'idempotency_conflict');
    }
    return c.json({ ride: await toRideDto(ride!) }, 201);
  } catch (err) {
    if (String((err as Error).message).includes("rides_one_active_idx")) {
      throw conflict("Ya tenés un viaje en curso.", "ride_in_progress");
    }
    throw err;
  }
});

rides.get("/active", async (c) => {
  const user = currentUser(c);
  const [row] = (await db()`
    select id from rides where rider_id = ${user.id} and status = any(${ACTIVE_STATUSES}::ride_status[])
    order by requested_at desc limit 1
  `) as { id: string }[];
  if (!row) return c.json({ ride: null });
  const ride = await advanceSimulation((await loadRide(row.id))!);
  return c.json({ ride: await toRideDto(ride) });
});

rides.get("/", async (c) => {
  const user = currentUser(c);
  const q = parse(z.object({ before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(50).default(20) }), c.req.query());
  const rows = (await db()`
    select r.id, r.status, r.ride_type, rt.name as ride_type_name, r.origin_title, r.dest_title, r.dest_address,
      r.price_estimate, r.final_price, r.tip, r.currency, r.payment_method, r.requested_at, r.completed_at,
      r.distance_m, r.duration_s, r.route_polyline, r.rating,
      d.first_name as driver_first_name, d.vehicle_make, d.vehicle_model
    from rides r
    left join drivers d on d.id = r.driver_id
    left join ride_types rt on rt.city_id = r.city_id and rt.id = r.ride_type
    where r.rider_id = ${user.id} and r.status not in ('searching', 'accepted', 'arrived', 'in_progress')
      and (${q.before ?? null}::timestamptz is null or r.requested_at < ${q.before ?? null}::timestamptz)
    order by r.requested_at desc
    limit ${q.limit}
  `) as Record<string, unknown>[];
  const items = rows.map((r) => ({
    id: r.id as string,
    status: r.status as string,
    rideType: r.ride_type as string,
    rideTypeName: (r.ride_type_name as string) ?? (r.ride_type as string),
    originTitle: r.origin_title as string,
    destinationTitle: r.dest_title as string,
    destinationAddress: r.dest_address as string | null,
    price: Number(r.final_price ?? r.price_estimate) + Number(r.tip ?? 0),
    currency: r.currency as string,
    paymentMethod: r.payment_method as string,
    requestedAt: new Date(r.requested_at as string).toISOString(),
    completedAt: r.completed_at ? new Date(r.completed_at as string).toISOString() : null,
    distanceM: r.distance_m as number,
    durationS: r.duration_s as number,
    polyline: r.route_polyline as string,
    rating: r.rating as number | null,
    driverFirstName: r.driver_first_name as string | null,
    vehicle: r.vehicle_make ? `${r.vehicle_make as string} ${r.vehicle_model as string}` : null,
  }));
  const last = items[items.length - 1];
  return c.json({ rides: items, nextCursor: items.length === q.limit && last ? last.requestedAt : null });
});

rides.get("/:id", async (c) => {
  const user = currentUser(c);
  const ride = await advanceSimulation(await ownedRide(c.req.param("id"), user.id));
  return c.json({ ride: await toRideDto(ride) });
});

// Reportar un problema con el viaje (también de viajes ya terminados): llega a operación como un incidente.
rides.post("/:id/report", async (c) => {
  const user = currentUser(c);
  const body = parse(reportSchema, await c.req.json());
  const ride = await ownedRide(c.req.param("id"), user.id);
  return c.json(await createReport("rider", user.id, ride.id, body), 201);
});

// Bloquear al conductor de un viaje: no vuelve a coincidir con esta persona (ver services/blocks.ts).
rides.post("/:id/block", async (c) => {
  const user = currentUser(c);
  const ride = await ownedRide(c.req.param("id"), user.id);
  if (!ride.driver_id) throw conflict("Este viaje no llegó a tener conductor.", "no_counterpart");
  const [driver] = await db()`select is_simulated from drivers where id = ${ride.driver_id}`;
  if (!driver || driver.is_simulated) throw conflict("Este conductor no se puede bloquear.", "not_blockable");
  return c.json({ blocked: true, ...(await blockPair("rider", user.id, ride.driver_id, ride.id)) });
});

rides.post("/:id/cancel", async (c) => {
  const user = currentUser(c);
  const body = parse(z.object({ reason: z.string().trim().max(120).optional() }), await c.req.json().catch(() => ({})));
  const ride = await ownedRide(c.req.param("id"), user.id);
  if (ride.status === "in_progress") throw conflict("El viaje ya empezó. Si necesitás ayuda, usá el botón de seguridad.", "already_started");
  if (!["searching", "accepted", "arrived"].includes(ride.status)) throw conflict("Este viaje ya terminó.", "not_active");
  await db()`update rides set status = 'canceled', canceled_at = now(), canceled_by = 'rider',
      cancel_reason = ${body.reason ?? null}, updated_at = now()
    where id = ${ride.id} and status in ('searching', 'accepted', 'arrived')`;
  return c.json({ ride: await toRideDto((await loadRide(ride.id))!) });
});

rides.post("/:id/rate", async (c) => {
  const user = currentUser(c);
  const body = parse(
    z.object({
      rating: z.number().int().min(1).max(5),
      tags: z.array(z.string().max(40)).max(8).default([]),
      comment: z.string().trim().max(500).optional(),
      tip: z.number().min(0).max(100_000).multipleOf(0.01).default(0),
    }),
    await c.req.json(),
  );
  const ride = await ownedRide(c.req.param("id"), user.id);
  if (ride.status !== "completed") throw conflict("Solo podés calificar viajes terminados.", "not_completed");
  const result = await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select pg_advisory_xact_lock(hashtextextended(${'ride:' + ride.id},0))`,
    q`update rides set rating = ${body.rating}, rating_tags = ${body.tags}, rating_comment = ${body.comment ?? null},
      tip = ${body.tip}, rated_at = now(), updated_at = now()
      where id = ${ride.id} and rider_id=${user.id} and rated_at is null
        and (${body.tip} = tip or payment_method = 'cash'
          or (payment_method = 'mercadopago' and not exists(select 1 from payment_checkouts where ride_id = ${ride.id})))
      returning id`,
  ]);
  const current = (await loadRide(ride.id))!;
  if (!result[2]?.length && (current.rating !== body.rating || Number(current.tip) !== body.tip
    || JSON.stringify(current.rating_tags ?? []) !== JSON.stringify(body.tags) || (current.rating_comment ?? '') !== (body.comment ?? ''))) {
    throw conflict('La calificación ya fue guardada o el importe está cerrado para el cobro.', 'rating_conflict');
  }
  return c.json({ ride: await toRideDto((await loadRide(ride.id))!) });
});

const AUTO_REPLIES: [RegExp, string][] = [
  [/(ya )?baj|salgo|voy saliendo/i, "¡Perfecto! Te espero en la puerta 👍"],
  [/d[oó]nde|cu[aá]nto falta|lleg/i, "Estoy a pocas cuadras, ya llego."],
  [/esquina|frente|enfrente|port[oó]n/i, "Dale, voy para ahí."],
  [/gracias/i, "¡De nada! 🙌"],
];

rides.get("/:id/messages", async (c) => {
  const user = currentUser(c);
  const ride = await ownedRide(c.req.param("id"), user.id);
  if (!['accepted','arrived','in_progress'].includes(ride.status)) throw conflict('El chat está disponible durante el viaje.','chat_closed');
  const rows = (await db()`
    select id, sender, body, created_at from ride_messages
    where ride_id = ${ride.id} and created_at <= now() order by created_at
  `) as { id: string; sender: string; body: string; created_at: string }[];
  return c.json({
    messages: rows.map((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: new Date(m.created_at).toISOString() })),
  });
});

rides.post("/:id/messages", async (c) => {
  const user = currentUser(c);
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(500) }), await c.req.json());
  const ride = await ownedRide(c.req.param("id"), user.id);
  if (!["accepted", "arrived", "in_progress"].includes(ride.status)) throw conflict("El chat está disponible durante el viaje.", "chat_closed");

  const [msg] = (await db()`with active as (
    select id from rides where id=${ride.id} and rider_id=${user.id} and status in ('accepted','arrived','in_progress') for update
  ) insert into ride_messages (ride_id, sender, body) select id,'rider',${body} from active
    returning id, sender, body, created_at`) as { id: string; sender: string; body: string; created_at: string }[];
  if(!msg)throw conflict('El chat está disponible durante el viaje.','chat_closed');

  if (ride.d_is_simulated !== false) {
    const reply = AUTO_REPLIES.find(([re]) => re.test(body))?.[1] ?? "¡Dale! Gracias por avisar.";
    await db()`insert into ride_messages (ride_id, sender, body, created_at)
      values (${ride.id}, 'driver', ${reply}, now() + interval '3 seconds')`;
  }
  return c.json({ message: { id: msg!.id, sender: msg!.sender, body: msg!.body, createdAt: new Date(msg!.created_at).toISOString() } }, 201);
});

/** Crea el link de pago de Mercado Pago (Checkout Pro) para un viaje terminado. */
rides.post("/:id/pay/mercadopago", async (c) => {
  const user = currentUser(c);
  const ride = await ownedRide(c.req.param("id"), user.id);
  return c.json(await checkoutFor(ride));
});
