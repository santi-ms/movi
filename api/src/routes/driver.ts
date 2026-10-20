import {displayLocation} from '../services/road-presentation.js';
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { env } from "../env.js";
import { safeEqual } from "../lib/crypto.js";
import { ApiError, badRequest, conflict, notFound, parse } from "../lib/errors.js";
import { bearing, haversine } from "../lib/geo.js";
import { historyCursor, parseHistoryCursor } from "../lib/history-cursor.js";
import { normalizeArPhone } from "../lib/phone.js";
import { currentAccount, operationalDriverId, requireDriverAuth, type DriverEnv } from "../middleware/driverAuth.js";
import { resolveCity } from "../services/cities.js";
import { rejectOffer, DISPATCH_LOCK } from "../services/dispatch.js";
import {
  DRIVER_ACTIVE,
  driverState,
  earningsFor,
  loadDriver,
  PIN_MAX_ATTEMPTS,
  toAccountDto,
  toDriverDto,
  toDriverRideDto,
  todayInAr,
} from "../services/drivers.js";
import { loadRide, type RideRow } from "../services/rides.js";
import { computeRoute, estimateRoute } from "../services/routing.js";
import { deleteDriver } from '../services/account-deletion.js';
import { ensureReviewRide, reviewLocation } from '../services/review-rides.js';
import {driverDocuments} from './private-documents.js';
import { createReport, reportSchema } from '../services/reports.js';
import { blockPair, listDriverBlocks, removeBlock } from '../services/blocks.js';

/** Radio para marcar "Llegué": evita avisarle al pasajero desde otra cuadra. */
const ARRIVE_RADIUS_M = 500;

type DriverRowWithSpeed={last_speed?:number|null};
export const driver = new Hono<DriverEnv>();
driver.use(requireDriverAuth);
driver.route('/',driverDocuments);
driver.post('/reapply',async c=>{
 const a=currentAccount(c);const r=await db().transaction(q=>[
  q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
  q`with changed as(update driver_accounts a set status='pending',updated_at=now() where id=${a.id} and status='rejected' and driver_id is not null
    and exists(select 1 from driver_sessions where id=${c.get('driverSessionId')} and revoked_at is null and expires_at>clock_timestamp()) returning id)
   insert into operation_audit(action,target_id,reason) select 'driver.reapplied',id,'Repostulación solicitada por el titular autenticado' from changed returning id`
 ]);if(!r[1]?.length)throw conflict('Solo una cuenta rechazada con perfil puede volver a postularse.','reapply_unavailable');return c.json({ok:true,status:'pending'});
});

const point = {
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};

const isUuid = (id: string) => z.uuid().safeParse(id).success;

async function state(driverId: string) {
  const s = await driverState(driverId);
  if (!s) throw notFound("No encontramos tu ficha de conductor");
  return s;
}

async function ownedRide(id: string, driverId: string): Promise<RideRow> {
  if (!isUuid(id)) throw notFound("Viaje no encontrado");
  const ride = await loadRide(id);
  if (!ride || ride.driver_id !== driverId) throw notFound("Viaje no encontrado");
  return ride;
}

// ---------- Perfil y vehículo ----------

driver.get("/me", async (c) => {
  const account = currentAccount(c);
  const d = account.driverId ? await loadDriver(account.driverId) : null;
  return c.json({ account: toAccountDto(account), driver: d ? {...toDriverDto(d),location:d.last_lat!==null&&d.last_lng!==null?await displayLocation({lat:d.last_lat,lng:d.last_lng},d.last_heading,(d as DriverRowWithSpeed).last_speed):null,locationAt:d.location_at?new Date(d.location_at).toISOString():null} : null });
});

/** Patentes argentinas: AB 123 CD y ABC 123 (autos), A123BCD y 123ABC (motos). */
function normalizePlate(input: string) {
  const p = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(p)) return `${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5)}`;
  if (/^[A-Z]{3}\d{3}$/.test(p)) return `${p.slice(0, 3)} ${p.slice(3)}`;
  if (/^[A-Z]\d{3}[A-Z]{3}$/.test(p) || /^\d{3}[A-Z]{3}$/.test(p)) return p;
  throw badRequest("Revisá la patente: por ejemplo AB 123 CD, ABC 123 o A123BCD.", "invalid_plate");
}

/** Alta (o corrección) de los datos del conductor y su vehículo. */
driver.put("/profile", async (c) => {
  const account = currentAccount(c);
  const body = parse(
    z.object({
      firstName: z.string().trim().min(1, "Ingresá tu nombre").max(40),
      lastName: z.string().trim().min(1, "Ingresá tu apellido").max(40),
      rideType: z.enum(["moto", "auto", "remis", "xl"]),
      vehicle: z.object({
        make: z.string().trim().min(1, "Ingresá la marca").max(30),
        model: z.string().trim().min(1, "Ingresá el modelo").max(30),
        color: z.string().trim().min(1, "Elegí el color").max(20),
        colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        plate: z.string().trim().min(6, "Revisá la patente").max(12),
      }),
      lat: point.lat.optional(),
      lng: point.lng.optional(),
      // Celular de contacto: solo hace falta si la cuenta no tiene un celular verificado (ingreso con Google o Apple)
      phone: z.string().trim().max(24).optional(),
    }),
    await c.req.json(),
  );
  const [existing] = (await db()`select d.phone from drivers d where d.id = ${account.driverId}::uuid`) as { phone: string | null }[];
  const contact = account.phone ? null : body.phone ? normalizeArPhone(body.phone) : null;
  if (!account.phone && !contact && !existing?.phone) {
    throw badRequest('Ingresá tu celular de contacto: lo usamos para confirmar tu identidad antes de aprobar tu cuenta.', 'phone_required');
  }
  const plate = normalizePlate(body.vehicle.plate);
  const city = body.lat !== undefined && body.lng !== undefined ? await resolveCity({ lat: body.lat, lng: body.lng }) : null;
  const colorHex = body.vehicle.colorHex ?? "#9CA3AF";

  const result=await db().transaction(q=>[
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select id from driver_accounts where id=${account.id} for update`,
    q`with allowed as (
      select a.* from driver_accounts a join driver_sessions s on s.account_id=a.id
      where a.id=${account.id} and s.id=${c.get('driverSessionId')}
        and s.revoked_at is null and s.expires_at>clock_timestamp()
        and not exists(select 1 from drivers d where d.id=a.driver_id and d.is_online)
        and not exists(select 1 from rides where driver_id=a.driver_id and status in ('accepted','arrived','in_progress'))
    ), updated as (
      update drivers d set first_name=${body.firstName},last_name=${body.lastName},ride_type=${body.rideType},
        vehicle_make=${body.vehicle.make},vehicle_model=${body.vehicle.model},vehicle_color=${body.vehicle.color},
        vehicle_color_hex=${colorHex},plate=${plate},city_id=coalesce(${city?.covered ? city.id : null},d.city_id),
        phone=coalesce(${contact}::text,d.phone)
      from allowed a where d.id=a.driver_id returning d.id
    ), created as (
      insert into drivers(city_id,first_name,last_name,phone,rating,trips_count,ride_type,vehicle_make,vehicle_model,vehicle_color,vehicle_color_hex,plate,is_simulated)
      select ${city?.covered ? city.id : null},${body.firstName},${body.lastName},coalesce(a.phone,${contact}::text),5,0,${body.rideType},
        ${body.vehicle.make},${body.vehicle.model},${body.vehicle.color},${colorHex},${plate},false
      from allowed a where a.driver_id is null returning id
    ), profile as(select id from updated union all select id from created)
    update driver_accounts a set driver_id=p.id,
      status=case when a.status='pending' and (${env.driverAutoApprove} or (${env.mode==='demo'} and a.is_review)) then 'approved' else a.status end,
      updated_at=now() from profile p where a.id=${account.id} returning a.driver_id,a.status`,
  ]);
  const row=result[2]?.[0];
  if(!row) {
    const [current]=await db()`select a.id,d.is_online from driver_accounts a left join drivers d on d.id=a.driver_id where a.id=${account.id}`;
    if(!current) throw new ApiError(401,'unauthorized','La cuenta ya no está disponible.');
    throw conflict('Desconectate y terminá el viaje antes de cambiar tus datos.','driver_online');
  }
  const driverId=row.driver_id as string;
  const status=row.status as typeof account.status;

  const d = await loadDriver(driverId);
  if(!d)throw new ApiError(401,'unauthorized','La cuenta ya no está disponible.');
  return c.json({ account: toAccountDto({ ...account, driverId, status }), driver: toDriverDto(d!) });
});

/** Borrado de cuenta (App Store 5.1.1(v)): la ficha y las sesiones se eliminan. */
driver.delete("/me", async (c) => {
  const account = currentAccount(c);
  await deleteDriver(account.id);
  return c.json({ ok: true });
});

// ---------- En línea y ubicación ----------

const locationSchema = z.object({
  ...point,
  heading: z.number().nullish(),
  speed: z.number().nullish(),
  accuracy: z.number().nullish(),
  /** Enviada por la tarea de segundo plano: mueve el auto pero no trae pedidos. */
  background: z.boolean().optional(),
});

/**
 * Guarda la ubicación. Si el GPS no da rumbo (parado), lo deduce del último movimiento.
 * Con la app a la vista además marca app_seen_at: solo así entra en el despacho.
 */
async function saveLocation(driverId: string, loc: z.infer<typeof locationSchema>, sessionId:string, connecting=false) {
  const prev = await loadDriver(driverId);
  let heading = loc.heading !== null && loc.heading !== undefined && loc.heading >= 0 ? loc.heading % 360 : null;
  if (heading === null && prev?.last_lat !== null && prev?.last_lat !== undefined && prev.last_lng !== null) {
    const from = { lat: prev.last_lat, lng: prev.last_lng };
    heading = haversine(from, loc) > 4 ? bearing(from, loc) : prev.last_heading;
  }
  const result=await db().transaction(q=>[
    ...(connecting?[q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`]:[]),
    q`update drivers set last_lat = ${loc.lat}, last_lng = ${loc.lng}, last_heading = ${heading},
      last_speed = ${loc.speed !== null && loc.speed !== undefined && loc.speed >= 0 ? loc.speed : null}, location_at = now(),
      app_seen_at = case when ${loc.background === true && !connecting} then app_seen_at else now() end,
      is_online=case when ${connecting} then true else is_online end,
      online_since=case when ${connecting} and not is_online then now() else online_since end
    where id = ${driverId}
      and (${connecting} or is_online or exists(select 1 from rides where driver_id=${driverId} and status in ('accepted','arrived','in_progress')))
      and exists(select 1 from driver_sessions s join driver_accounts a on a.id=s.account_id
        where s.id=${sessionId} and s.revoked_at is null and s.expires_at>clock_timestamp() and a.driver_id=${driverId} and a.status='approved')
    returning id`,
  ]);
  if(!result.at(-1)?.length)throw conflict('No estamos compartiendo ubicación. Volvé a conectarte si querés recibir viajes.','tracking_inactive');
}

driver.post("/online", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  let loc = parse(locationSchema, await c.req.json());
  loc = {...loc,...await reviewLocation(currentAccount(c),loc)};
  await saveLocation(driverId, loc,c.get('driverSessionId')!,true);
  await ensureReviewRide(currentAccount(c),c.get('driverSessionId')!);
  return c.json({ state: await state(driverId) });
});

driver.post("/offline", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK}, 0))`,
    q`update drivers set is_online = false, online_since = null where id = ${driverId}`,
    q`update ride_offers set status = 'rejected', responded_at = now() where driver_id = ${driverId} and status = 'offered'
      and ride_id in (select id from rides where offer_driver_id = ${driverId} and status = 'searching')`,
    q`update rides set offer_driver_id = null, offer_expires_at = null, updated_at = now(),
        status=case when review_driver_account_id is not null then 'canceled'::ride_status else status end,
        canceled_at=case when review_driver_account_id is not null then now() else canceled_at end,
        canceled_by=case when review_driver_account_id is not null then 'system' else canceled_by end
      where offer_driver_id = ${driverId} and status = 'searching'`,
  ]);
  return c.json({ state: await state(driverId) });
});

/** Ubicación periódica (cada pocos segundos) + estado en la misma respuesta. */
driver.post("/location", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  let loc = parse(locationSchema, await c.req.json());
  loc = {...loc,...await reviewLocation(currentAccount(c),loc)};
  await saveLocation(driverId, loc,c.get('driverSessionId')!);
  if (loc.background) return c.json({ ok: true });
  return c.json({ state: await state(driverId) });
});

driver.get("/state", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  await db()`update drivers set app_seen_at = now() where id = ${driverId}`;
  return c.json({ state: await state(driverId) });
});

// ---------- Pedidos ----------

driver.post("/offers/:rideId/accept", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const rideId = c.req.param("rideId");
  if (!isUuid(rideId)) throw notFound("Pedido no encontrado");
  const ride = await loadRide(rideId);
  const gone = () => conflict("El pedido ya no está disponible.", "offer_gone");
  if (ride?.driver_id === driverId && ['accepted', 'arrived', 'in_progress', 'completed'].includes(ride.status)) {
    return c.json({ ride: toDriverRideDto(ride) });
  }
  // Se vuelve a verificar el vencimiento dentro del UPDATE, después de calcular la ruta.
  if (!ride || ride.status !== "searching" || ride.offer_driver_id !== driverId) throw gone();
  if (new Date(ride.offer_expires_at ?? 0).getTime() <= Date.now()) throw gone();

  const me = await loadDriver(driverId);
  const origin = { lat: ride.origin_lat, lng: ride.origin_lng };
  const from = me?.last_lat !== null && me?.last_lat !== undefined && me.last_lng !== null ? { lat: me.last_lat, lng: me.last_lng } : null;
  const approach = from ? await computeRoute(from, origin) : estimateRoute(origin, origin);

  try {
    const result = await db().transaction((q) => [
      q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK}, 0))`,
      q`with accepted as (
      update rides set status = 'accepted', driver_id = ${driverId}, accepted_at = now(),
        offer_driver_id = null, offer_expires_at = null,
        approach_polyline = ${approach.polyline}, approach_distance_m = ${approach.distanceM},
        approach_duration_s = ${Math.max(30, approach.durationS)}, updated_at = now()
      where id = ${rideId} and status = 'searching' and offer_driver_id = ${driverId}
        and not exists(select 1 from user_blocks b where b.rider_id = rides.rider_id and b.driver_id = ${driverId})
        and (review_driver_account_id is null or (${env.mode === 'demo' && env.demoReviewRides} and review_driver_account_id=${currentAccount(c).id}
          and exists(select 1 from driver_accounts where id=${currentAccount(c).id} and is_review and phone=${env.reviewDriverPhone})))
        and offer_expires_at > clock_timestamp()
        and exists(select 1 from driver_sessions where id = ${c.get('driverSessionId')}
          and revoked_at is null and expires_at > clock_timestamp())
        and exists(select 1 from drivers d join driver_accounts a on a.driver_id = d.id
          where d.id = ${driverId} and d.is_online and a.status = 'approved'
            and (not a.is_review or ${env.mode === 'demo'})
            and d.location_at > clock_timestamp() - interval '45 seconds'
            and d.app_seen_at > clock_timestamp() - interval '30 seconds')
      returning id)
      update ride_offers set status = 'accepted', responded_at = now()
        where ride_id in (select id from accepted) and driver_id = ${driverId} returning ride_id`,
    ]);
    const updated = result[1] ?? [];
    if (updated.length === 0) {
      const latest = await loadRide(rideId);
      if (!latest || latest.driver_id !== driverId || !['accepted','arrived','in_progress','completed'].includes(latest.status)) throw gone();
    }
  } catch (err) {
    if (String((err as Error).message).includes("rides_driver_one_active_idx")) {
      throw conflict("Ya tenés un viaje en curso.", "driver_busy");
    }
    throw err;
  }
  return c.json({ ride: toDriverRideDto((await loadRide(rideId))!) });
});

driver.post("/offers/:rideId/reject", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const rideId = c.req.param("rideId");
  if (!isUuid(rideId)) throw notFound("Pedido no encontrado");
  await rejectOffer(rideId, driverId);
  return c.json({ state: await state(driverId) });
});

// ---------- Viaje ----------

driver.get("/rides/:id", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  return c.json({ ride: toDriverRideDto(await ownedRide(c.req.param("id"), driverId)) });
});

driver.post("/rides/:id/arrive", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (ride.status !== "accepted") throw conflict("Este viaje no está esperando tu llegada.", "bad_status");
  if(ride.d_last_lat===null || ride.d_last_lng===null || !ride.d_location_at || Date.now()-new Date(ride.d_location_at).getTime()>45_000) {
    throw conflict('Actualizá tu ubicación antes de marcar que llegaste.','gps_required');
  }
  if (ride.d_last_lat !== null && ride.d_last_lng !== null) {
    const away = haversine({ lat: ride.d_last_lat, lng: ride.d_last_lng }, { lat: ride.origin_lat, lng: ride.origin_lng });
    if (away > ARRIVE_RADIUS_M) {
      throw conflict(`Todavía estás a ${Math.round(away / 100) * 100} m del punto de encuentro.`, "too_far");
    }
  }
  const arrived=await db()`update rides set status = 'arrived', arrived_at = now(), updated_at = now() where id = ${ride.id} and status = 'accepted'
    and exists(select 1 from drivers d where d.id=${driverId} and d.last_lat is not null and d.last_lng is not null
      and d.location_at>clock_timestamp()-interval '45 seconds'
      and geo_distance_m(d.last_lat,d.last_lng,origin_lat,origin_lng)<=${ARRIVE_RADIUS_M}) returning id`;
  if(!arrived.length)throw conflict('El estado o la ubicación cambió. Actualizá el viaje antes de marcar que llegaste.','arrival_unavailable');
  return c.json({ ride: toDriverRideDto((await loadRide(ride.id))!) });
});

/** Arranca el viaje solo con el PIN que el pasajero ve en su app: confirma que subió al auto correcto. */
driver.post("/rides/:id/start", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const { pin } = parse(z.object({ pin: z.string().regex(/^\d{4}$/, "El PIN tiene 4 números") }), await c.req.json());
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (ride.status !== "arrived") throw conflict("Marcá que llegaste antes de iniciar el viaje.", "bad_status");
  if (ride.pin_attempts >= PIN_MAX_ATTEMPTS) {
    throw new ApiError(429, "pin_locked", "Demasiados intentos. Llamá a soporte para iniciar este viaje.");
  }
  if (!safeEqual(pin, ride.pin_code)) {
    const [row] = (await db()`update rides set pin_attempts = pin_attempts + 1 where id = ${ride.id}
      and status = 'arrived' and pin_attempts < ${PIN_MAX_ATTEMPTS}
      returning pin_attempts`) as { pin_attempts: number }[];
    if (!row) throw new ApiError(429, 'pin_locked', 'No hay más intentos disponibles o el viaje cambió de estado.');
    const left = PIN_MAX_ATTEMPTS - (row?.pin_attempts ?? PIN_MAX_ATTEMPTS);
    throw badRequest(
      left > 0 ? `El PIN no coincide. Pedíselo de nuevo al pasajero (${left === 1 ? 'te queda 1 intento' : `te quedan ${left} intentos`}).` : "El PIN no coincide.",
      "pin_invalid",
    );
  }
  const started = await db()`update rides set status = 'in_progress', started_at = now(), updated_at = now()
    where id = ${ride.id} and status = 'arrived' and pin_attempts < ${PIN_MAX_ATTEMPTS} returning id`;
  if (!started.length) throw conflict('El PIN está bloqueado o el viaje cambió de estado.', 'pin_unavailable');
  return c.json({ ride: toDriverRideDto((await loadRide(ride.id))!) });
});

driver.post("/rides/:id/complete", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (ride.status !== "in_progress" && ride.status !== 'completed') throw conflict("Este viaje no está en curso.", "bad_status");
  // Precio cerrado: se cobra lo mismo que vio el pasajero al pedir.
  await db().transaction(q=>[q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,q`with finished as (
    update rides set status = 'completed', completed_at = now(), final_price = price_estimate, updated_at = now()
    where id = ${ride.id} and status = 'in_progress' returning driver_id
  ) update drivers set trips_count = trips_count + 1 where id in (select driver_id from finished)`]);
  return c.json({ ride: toDriverRideDto((await loadRide(ride.id))!) });
});

/** El conductor confirma que recibió el efectivo. */
driver.post("/rides/:id/cash", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (ride.status !== "completed") throw conflict("Podés cobrar cuando termine el viaje.", "not_completed");
  if (ride.payment_method !== "cash") throw conflict("Este viaje se paga con Mercado Pago.", "not_cash");
  await db().transaction((q) => [
    q`select pg_advisory_xact_lock(hashtextextended(${DISPATCH_LOCK},0))`,
    q`select pg_advisory_xact_lock(hashtextextended(${'ride:' + ride.id},0))`,
    q`update rides set payment_status = 'paid', paid_at = now(), paid_amount = coalesce(final_price,price_estimate) + tip, updated_at = now()
      where id = ${ride.id} and status = 'completed' and payment_status <> 'paid'`,
  ]);
  return c.json({ ride: toDriverRideDto((await loadRide(ride.id))!) });
});

// Reportar un problema con el viaje (también si la cuenta está suspendida): llega a operación como un incidente.
driver.post("/rides/:id/report", async (c) => {
  const account = currentAccount(c);
  const body = parse(reportSchema, await c.req.json());
  if (!account.driverId) throw notFound("Viaje no encontrado");
  const ride = await ownedRide(c.req.param("id"), account.driverId);
  return c.json(await createReport("driver", account.id, ride.id, body), 201);
});

// Bloquear al pasajero de un viaje: no vuelve a coincidir con este conductor (ver services/blocks.ts).
driver.post("/rides/:id/block", async (c) => {
  const account = currentAccount(c);
  if (!account.driverId) throw notFound("Viaje no encontrado");
  const ride = await ownedRide(c.req.param("id"), account.driverId);
  if (!ride.rider_id) throw conflict("Este pasajero ya no tiene cuenta.", "no_counterpart");
  return c.json({ blocked: true, ...(await blockPair("driver", ride.rider_id, account.driverId, ride.id)) });
});

driver.get("/blocks", async (c) => {
  const account = currentAccount(c);
  return c.json({ blocks: account.driverId ? await listDriverBlocks(account.driverId) : [] });
});

driver.delete("/blocks/:id", async (c) => {
  const account = currentAccount(c);
  const id = c.req.param("id");
  if (!account.driverId || !isUuid(id)) throw notFound("No encontramos ese bloqueo.");
  await removeBlock("driver", account.driverId, id);
  return c.json({ ok: true });
});

driver.post("/rides/:id/cancel", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const body = parse(z.object({ reason: z.string().trim().max(120).optional() }), await c.req.json().catch(() => ({})));
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (ride.status === "in_progress") throw conflict("El viaje ya empezó: terminalo al llegar al destino.", "already_started");
  if (ride.status !== "accepted" && ride.status !== "arrived") throw conflict("Este viaje ya terminó.", "not_active");
  const reason = body.reason || (ride.status === "arrived" ? "El pasajero no se presentó" : "El conductor tuvo un inconveniente");
  await db()`update rides set status = 'canceled', canceled_at = now(), canceled_by = 'driver', cancel_reason = ${reason}, updated_at = now()
    where id = ${ride.id} and status in ('accepted', 'arrived')`;
  return c.json({ ride: toDriverRideDto((await loadRide(ride.id))!) });
});

driver.get("/rides/:id/messages", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (!(DRIVER_ACTIVE as readonly string[]).includes(ride.status)) throw conflict('El chat está disponible durante el viaje.','chat_closed');
  const rows = (await db()`
    select id, sender, body, created_at from ride_messages
    where ride_id = ${ride.id} and created_at <= now() order by created_at
  `) as { id: string; sender: string; body: string; created_at: string }[];
  return c.json({
    messages: rows.map((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: new Date(m.created_at).toISOString() })),
  });
});

driver.post("/rides/:id/messages", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(500) }), await c.req.json());
  const ride = await ownedRide(c.req.param("id"), driverId);
  if (!(DRIVER_ACTIVE as readonly string[]).includes(ride.status)) throw conflict("El chat está disponible durante el viaje.", "chat_closed");
  const [msg] = (await db()`with active as (
    select id from rides where id=${ride.id} and driver_id=${driverId} and status in ('accepted','arrived','in_progress') for update
  ) insert into ride_messages (ride_id, sender, body) select id,'driver',${body} from active
    returning id, sender, body, created_at`) as { id: string; sender: string; body: string; created_at: string }[];
  if(!msg)throw conflict('El chat está disponible durante el viaje.','chat_closed');
  return c.json({ message: { id: msg!.id, sender: msg!.sender, body: msg!.body, createdAt: new Date(msg!.created_at).toISOString() } }, 201);
});

// ---------- Ganancias ----------

driver.get("/earnings", async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const { date } = parse(z.object({ date: z.iso.date().optional() }), c.req.query());
  return c.json(await earningsFor(driverId, date ?? todayInAr()));
});

/** Historial propio, estable incluso cuando dos viajes comparten fecha. Sin datos del pasajero. */
driver.get('/history', async (c) => {
  const driverId = operationalDriverId(currentAccount(c));
  const query = parse(z.object({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().optional() }), c.req.query());
  const before = parseHistoryCursor(query.cursor);
  const rows = await db()`select id, status, origin_title, dest_title, coalesce(final_price, price_estimate) as fare,
    tip, payment_method, payment_status, requested_at::text as cursor_at, completed_at, canceled_at
    from rides where driver_id = ${driverId} and status in ('completed', 'canceled')
      and (${before.at}::timestamptz is null or (requested_at, id) < (${before.at}::timestamptz, ${before.id}::uuid))
    order by requested_at desc, id desc limit ${query.limit + 1}`;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return c.json({ rides: page.map((r) => ({ id: r.id, status: r.status, originTitle: r.origin_title,
    destinationTitle: r.dest_title, fare: Number(r.fare), tip: Number(r.tip), paymentMethod: r.payment_method,
    paymentStatus: r.payment_status, requestedAt: new Date(r.cursor_at).toISOString(),
    completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
    canceledAt: r.canceled_at ? new Date(r.canceled_at).toISOString() : null,
  })), nextCursor: rows.length > query.limit && last ? historyCursor(last.cursor_at, last.id) : null });
});
