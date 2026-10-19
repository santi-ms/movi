/**
 * Prueba de punta a punta con un conductor REAL (app MOVI Conductor) contra la
 * base real: alta del conductor, en línea, pedido entrante (rechazo y aceptación),
 * ubicación en vivo que ve el pasajero, chat, llegada, PIN, viaje, cobro en
 * efectivo, ganancias del día y borrado de ambas cuentas de prueba.
 * Uso: `npm run smoke:driver`
 */
import { assertIntegrationTarget } from "./lib/integration-guard.js";
import target from "../integration-target.json" with { type: "json" };

assertIntegrationTarget(process.env, [], target);
process.env.SIMULATED_DRIVERS = "false"; // que nadie "simulado" se meta en la prueba
process.env.OTP_DEV_MODE = "true";
process.env.DRIVER_AUTO_APPROVE = "true";
const { app } = await import("../src/api.js");
const { db } = await import("../src/db.js");
const { env } = await import("../src/env.js");
const { decodePolyline, haversine, offset, pointAlong } = await import("../src/lib/geo.js");
type LatLng = { lat: number; lng: number };

const ORIGIN = { lat: -27.4862, lng: -55.1196, title: "Plaza San Martín", address: "Oberá, Misiones" };
const DEST = { lat: -27.4765, lng: -55.1335, title: "Terminal de Ómnibus", address: "Oberá, Misiones" };
const DRIVER_START = offset(ORIGIN, 750, 40);

async function request(method: string, path: string, token: string, body?: unknown) {
  const res = await app.request(path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as Record<string, unknown> & { error?: { code: string; message: string } } };
}

async function call<T>(method: string, path: string, token: string, body?: unknown): Promise<T> {
  const { status, json } = await request(method, path, token, body);
  if (status >= 400) throw new Error(`${method} ${path} → ${status} ${json.error?.code}: ${json.error?.message}`);
  return json as T;
}

/** Espera un error con ese código (para probar los controles). */
async function fails(code: string, method: string, path: string, token: string, body?: unknown) {
  const { status, json } = await request(method, path, token, body);
  if (status < 400 || json.error?.code !== code) throw new Error(`${path}: esperaba error "${code}" y vino ${status} ${json.error?.code}`);
  return json.error.message;
}

function expect(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Falló: ${msg}`);
}

const step = (msg: string) => console.log(`✓ ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Stop = LatLng & { title: string };
type Offer = { rideId: string; price: number; pickupDistanceM: number; expiresAt: string; rider: { firstName: string } };
type DriverRide = {
  id: string;
  status: string;
  price: number;
  approachPolyline: string | null;
  polyline: string;
  paymentStatus: string;
  etaS: number | null;
  progress: number | null;
  rider: { firstName: string; phone: string | null };
};
type State = { online: boolean; offer: Offer | null; ride: DriverRide | null; toCollect: DriverRide | null };
type RiderRide = {
  id: string;
  status: string;
  pin: string | null;
  driver: { id: string; firstName: string; vehicle: { plate: string } } | null;
  driverLocation: (LatLng & { heading: number }) | null;
  etaS: number | null;
  progress: number | null;
  finalPrice: number | null;
  paymentStatus: string;
};

async function login(prefix: string, phone: string) {
  const start = await call<{ devCode: string; phone: string }>("POST", `${prefix}/otp/start`, "", { phone });
  return call<{ token: string; isNew: boolean; account?: { status: string } }>("POST", `${prefix}/otp/verify`, "", {
    phone: start.phone,
    code: start.devCode,
  });
}

let riderToken = "";
let driverToken = "";
let driverId = "";
const fixtureRideIds:string[]=[];

try {
  // ---------- Alta del conductor ----------
  const dLogin = await login("/v1/driver/auth", "11 0000 0002");
  driverToken = dLogin.token;
  step(`conductor: sesión iniciada (cuenta nueva: ${dLogin.isNew})`);

  await fails("signup_required", "POST", "/v1/driver/online", driverToken, DRIVER_START);
  step("sin ficha completa no puede ponerse en línea");

  const profile = await call<{ account: { status: string }; driver: { id: string; vehicle: { plate: string } } }>(
    "PUT",
    "/v1/driver/profile",
    driverToken,
    {
      firstName: "Prueba",
      lastName: "Conductor",
      rideType: "auto",
      vehicle: { make: "Toyota", model: "Etios", color: "Blanco", colorHex: "#F3F4F6", plate: "ab123cd" },
      ...DRIVER_START,
    },
  );
  driverId = profile.driver.id;
  expect(profile.account.status === "approved", "el conductor quedó aprobado");
  expect(profile.driver.vehicle.plate === "AB 123 CD", "la patente se normaliza");
  step(`conductor registrado: Toyota Etios ${profile.driver.vehicle.plate} (${profile.account.status})`);

  let state = (await call<{ state: State }>("POST", "/v1/driver/online", driverToken, DRIVER_START)).state;
  expect(state.online, "quedó en línea");
  step("conductor en línea a 750 m de la plaza");

  // ---------- Pasajero pide ----------
  riderToken = (await login("/v1/auth", "11 0000 0003")).token;
  await call("PATCH", "/v1/me", riderToken, { firstName: "Pasajera", lastName: "Prueba" });
  step("pasajera: sesión iniciada");

  const { drivers } = await call<{ drivers: { id: string }[] }>("GET", `/v1/drivers/nearby?lat=${ORIGIN.lat}&lng=${ORIGIN.lng}`, riderToken);
  expect(drivers.some((d) => d.id === driverId), "el conductor real aparece en 'autos cerca'");
  step(`autos cerca: ${drivers.length} (incluye al conductor real)`);

  const quote = await call<{ id: string; options: { rideType: string; price: number }[] }>("POST", "/v1/quotes", riderToken, {
    origin: ORIGIN,
    destination: DEST,
  });
  const price = quote.options.find((o) => o.rideType === "auto")!.price;
  const order = { quoteId: quote.id, rideType: "auto", paymentMethod: "cash", note: "Estoy en la esquina" };

  // Primer pedido: el conductor lo rechaza.
  const first = (await call<{ ride: RiderRide }>("POST", "/v1/rides", riderToken, order)).ride;
  fixtureRideIds.push(first.id);
  state = (await call<{ state: State }>("POST", "/v1/driver/location", driverToken, DRIVER_START)).state;
  expect(state.offer?.rideId === first.id, "le llega el pedido al conductor");
  expect(state.offer.price === price, "la oferta muestra el precio cerrado");
  step(`pedido entrante: $${state.offer.price}, retiro a ${state.offer.pickupDistanceM} m, de ${state.offer.rider.firstName}`);

  state = (await call<{ state: State }>("POST", `/v1/driver/offers/${first.id}/reject`, driverToken)).state;
  expect(state.offer === null, "rechazado, no se le vuelve a ofrecer");
  const stillSearching = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${first.id}`, riderToken)).ride;
  expect(stillSearching.status === "searching", "el pasajero sigue buscando");
  await call("POST", `/v1/rides/${first.id}/cancel`, riderToken, { reason: "Prueba" });
  step("conductor rechazó el pedido; la pasajera canceló y vuelve a pedir");

  // Segundo pedido: lo acepta.
  order.quoteId = (await call<{ id: string }>('POST','/v1/quotes',riderToken,{origin:ORIGIN,destination:DEST})).id;
  const ride = (await call<{ ride: RiderRide }>("POST", "/v1/rides", riderToken, order)).ride;
  fixtureRideIds.push(ride.id);
  state = (await call<{ state: State }>("POST", "/v1/driver/location", driverToken, DRIVER_START)).state;
  expect(state.offer?.rideId === ride.id, "llega el segundo pedido");
  const accepted = (await call<{ ride: DriverRide }>("POST", `/v1/driver/offers/${ride.id}/accept`, driverToken)).ride;
  expect(accepted.status === "accepted" && accepted.approachPolyline, "aceptado con ruta hasta el pasajero");
  expect(accepted.rider.phone?.startsWith("+549"), "el conductor ve el celular del pasajero durante el viaje");
  step(`aceptado: ${accepted.rider.firstName} lo espera, llegada estimada en ${accepted.etaS}s`);

  let seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${ride.id}`, riderToken)).ride;
  expect(seen.status === "accepted" && seen.driver?.firstName === "Prueba", "la pasajera ve al conductor real");
  expect(seen.driverLocation && haversine(seen.driverLocation, DRIVER_START) < 5, "la posición sale del GPS del conductor");
  expect(seen.pin, "la pasajera tiene su PIN");
  step(`pasajera ve: ${seen.driver.firstName} · ${seen.driver.vehicle.plate}, ETA ${seen.etaS}s, PIN ${seen.pin}`);

  await fails("too_far", "POST", `/v1/driver/rides/${ride.id}/arrive`, driverToken);
  step("no puede marcar 'Llegué' estando lejos");

  // ---------- En camino: la ubicación real mueve el auto en la app del pasajero ----------
  const approach = decodePolyline(accepted.approachPolyline);
  let lastProgress = -1;
  for (const f of [0.35, 0.7, 1]) {
    const at = pointAlong(approach, f).point;
    await call("POST", "/v1/driver/location", driverToken, { ...at, heading: -1, speed: 8 });
    seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${ride.id}`, riderToken)).ride;
    expect(seen.driverLocation && haversine(seen.driverLocation, at) < 5, "la pasajera ve la posición nueva");
    expect((seen.progress ?? 0) > lastProgress, "el progreso avanza");
    lastProgress = seen.progress ?? 0;
    step(`en camino ${Math.round(f * 100)}%: progreso ${(lastProgress * 100).toFixed(0)}%, ETA ${seen.etaS}s, rumbo ${Math.round(seen.driverLocation.heading)}°`);
  }

  // ---------- Chat ----------
  await call("POST", `/v1/driver/rides/${ride.id}/messages`, driverToken, { body: "Estoy llegando, auto blanco" });
  await call("POST", `/v1/rides/${ride.id}/messages`, riderToken, { body: "Ya bajo" });
  const { messages } = await call<{ messages: { sender: string; body: string }[] }>("GET", `/v1/driver/rides/${ride.id}/messages`, driverToken);
  expect(messages.length === 2, "sin respuestas automáticas: hablan dos personas");
  step(`chat: ${messages.map((m) => `${m.sender}: ${m.body}`).join(" | ")}`);

  // ---------- Llegada y PIN ----------
  const arrived = (await call<{ ride: DriverRide }>("POST", `/v1/driver/rides/${ride.id}/arrive`, driverToken)).ride;
  expect(arrived.status === "arrived", "llegó");
  seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${ride.id}`, riderToken)).ride;
  expect(seen.status === "arrived", "la pasajera ve que llegó");
  step("conductor llegó; la pasajera recibe el aviso");

  const wrong = seen.pin === "1234" ? "4321" : "1234";
  const msg = await fails("pin_invalid", "POST", `/v1/driver/rides/${ride.id}/start`, driverToken, { pin: wrong });
  step(`PIN incorrecto rechazado: "${msg}"`);
  const started = (await call<{ ride: DriverRide }>("POST", `/v1/driver/rides/${ride.id}/start`, driverToken, { pin: seen.pin })).ride;
  expect(started.status === "in_progress", "viaje iniciado con el PIN correcto");
  step("viaje iniciado con el PIN de la pasajera");
  await fails('ride_in_progress', 'POST', '/v1/driver/auth/logout', driverToken);
  step('cerrar sesión con un viaje activo está bloqueado');

  // ---------- Viaje ----------
  const route = decodePolyline(started.polyline);
  lastProgress = -1;
  for (const f of [0.5, 1]) {
    const at = pointAlong(route, f).point;
    // A mitad de camino la app está en segundo plano (el conductor navega con Waze).
    const res = await call<{ ok?: boolean; state?: State }>("POST", "/v1/driver/location", driverToken, { ...at, heading: 270, background: f < 1 });
    expect(f < 1 ? res.ok && !res.state : res.state, "en segundo plano solo se guarda la ubicación");
    seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${ride.id}`, riderToken)).ride;
    expect(seen.status === "in_progress" && (seen.progress ?? 0) > lastProgress, "el viaje avanza para la pasajera");
    lastProgress = seen.progress ?? 0;
    step(`en viaje ${Math.round(f * 100)}%${f < 1 ? " (app en segundo plano)" : ""}: progreso ${(lastProgress * 100).toFixed(0)}%, faltan ${seen.etaS}s`);
  }

  const done = (await call<{ ride: DriverRide }>("POST", `/v1/driver/rides/${ride.id}/complete`, driverToken)).ride;
  expect(done.status === "completed" && done.price === price, "terminado con el precio cerrado");
  expect(done.rider.phone === null, "terminado el viaje, el celular del pasajero ya no se muestra");
  seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${ride.id}`, riderToken)).ride;
  expect(seen.status === "completed" && seen.finalPrice === price, "la pasajera ve el viaje terminado");
  step(`viaje terminado: $${done.price} en efectivo`);

  // ---------- Cobro ----------
  state = (await call<{ state: State }>("GET", "/v1/driver/state", driverToken)).state;
  expect(state.toCollect?.id === ride.id, "queda pendiente de cobro");
  const paid = (await call<{ ride: DriverRide }>("POST", `/v1/driver/rides/${ride.id}/cash`, driverToken)).ride;
  expect(paid.paymentStatus === "paid", "cobrado");
  state = (await call<{ state: State }>("GET", "/v1/driver/state", driverToken)).state;
  expect(state.toCollect === null, "ya no figura como pendiente");
  step("efectivo cobrado");

  await call("POST", `/v1/rides/${ride.id}/rate`, riderToken, { rating: 5, tags: ["Amable"], tip: 500 });
  step("la pasajera calificó con 5 estrellas y $500 de propina");

  // ---------- Ganancias ----------
  const earnings = await call<{ date: string; totals: { total: number; trips: number; cash: number; tips: number } }>(
    "GET",
    "/v1/driver/earnings",
    driverToken,
  );
  expect(earnings.totals.trips === 1 && earnings.totals.total === price + 500, "las ganancias suman tarifa y propina");
  step(`ganancias de hoy (${earnings.date}): $${earnings.totals.total} en ${earnings.totals.trips} viaje(s), propinas $${earnings.totals.tips}`);

  order.quoteId = (await call<{ id: string }>('POST','/v1/quotes',riderToken,{origin:ORIGIN,destination:DEST})).id;
  const canceledOwn = (await call<{ ride: RiderRide }>('POST', '/v1/rides', riderToken, order)).ride;
  fixtureRideIds.push(canceledOwn.id);
  await call('POST', '/v1/driver/location', driverToken, DRIVER_START);
  await call('POST', `/v1/driver/offers/${canceledOwn.id}/accept`, driverToken);
  await call('POST', `/v1/driver/rides/${canceledOwn.id}/cancel`, driverToken, { reason: 'Prueba de historial' });
  const history = await call<{ rides: { id: string; status: string }[]; nextCursor: string | null }>('GET', '/v1/driver/history?limit=1', driverToken);
  expect(history.rides.length === 1 && history.rides[0]!.id === canceledOwn.id && history.rides[0]!.status === 'canceled', 'historial incluye cancelados propios');
  expect(Boolean(history.nextCursor), 'historial ofrece página siguiente');
  const next = await call<{ rides: { id: string }[] }>('GET', `/v1/driver/history?limit=1&cursor=${encodeURIComponent(history.nextCursor!)}`, driverToken);
  expect(next.rides.length === 1 && next.rides[0]!.id === ride.id, 'paginación incluye completado sin repetir viaje');
  await fails('invalid_cursor', 'GET', '/v1/driver/history?cursor=invalid!', driverToken);
  step('historial propio paginado y cursor inválido verificados');

  // ---------- Con el simulador activo, si el conductor real rechaza, sigue uno simulado ----------
  env.simulatedDrivers = true;
  order.quoteId = (await call<{ id: string }>('POST','/v1/quotes',riderToken,{origin:ORIGIN,destination:DEST})).id;
  const third = (await call<{ ride: RiderRide }>("POST", "/v1/rides", riderToken, order)).ride;
  fixtureRideIds.push(third.id);
  state = (await call<{ state: State }>("POST", "/v1/driver/location", driverToken, DRIVER_START)).state;
  expect(state.offer?.rideId === third.id, "el pedido va primero al conductor real");
  await call("POST", `/v1/driver/offers/${third.id}/reject`, driverToken);
  // El fallback es eventual y se activa al consultar; no depende de un sleep exacto.
  const fallbackDeadline = Date.now() + 20_000;
  do {
    seen = (await call<{ ride: RiderRide }>("GET", `/v1/rides/${third.id}`, riderToken)).ride;
    if (seen.status !== "searching") break;
    await sleep(500);
  } while (Date.now() < fallbackDeadline);
  expect(seen.status === "accepted" && seen.driver && seen.driver.id !== driverId, "lo toma un conductor simulado");
  await call("POST", `/v1/rides/${third.id}/cancel`, riderToken, { reason: "Prueba" });
  env.simulatedDrivers = false;
  step(`rechazado por el conductor real, lo tomó el simulado ${seen.driver.firstName}`);

  state = (await call<{ state: State }>("POST", "/v1/driver/offline", driverToken)).state;
  expect(!state.online, "fuera de línea");
  step("conductor fuera de línea");
} finally {
  // ---------- Limpieza ----------
  await db()`delete from rides where id=any(${fixtureRideIds}::uuid[])`;
  if (riderToken) {const r=await request("DELETE", "/v1/me", riderToken);if(r.status!==200)throw Error('No se borró el pasajero de smoke');}
  if (driverToken) {const r=await request("DELETE", "/v1/driver/me", driverToken);if(r.status!==200)throw Error('No se borró el conductor de smoke');}
  if((await db()`select id from rides where id=any(${fixtureRideIds}::uuid[])`).length)throw Error('Viajes de fixture sin limpiar');
  if (driverId) {
    const left = (await db()`select id from drivers where id = ${driverId}`) as unknown[];
    if (left.length) throw new Error("La ficha del conductor de prueba no se borró");
  }
  console.log("· cuentas de prueba eliminadas");
}
console.log("\nConductor real: todo OK ✅");

export {};
