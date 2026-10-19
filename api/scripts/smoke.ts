/**
 * Prueba de punta a punta contra la base real: login, cotización, viaje
 * completo con el simulador acelerado, chat, calificación, historial y
 * borrado de la cuenta de prueba. Uso: `npm run smoke`
 */
import { assertIntegrationTarget } from "./lib/integration-guard.js";
import target from "../integration-target.json" with { type: "json" };

assertIntegrationTarget(process.env, [], target);
process.env.SIM_TIME_SCALE = "40";
process.env.OTP_DEV_MODE = "true";
const { app } = await import("../src/api.js");
const {db}=await import('../src/db.js');
let fixtureRideId:string|null=null;

const ORIGIN = { lat: -27.4862, lng: -55.1196, title: "Plaza San Martín", address: "Oberá, Misiones" };
const DEST = { lat: -27.4765, lng: -55.1335, title: "Terminal de Ómnibus", address: "Oberá, Misiones" };
let token = "";

async function call<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await app.request(path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${json.error?.message}`);
  return json;
}

const step = (msg: string) => console.log(`✓ ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const start = await call<{ devCode: string; phone: string }>("POST", "/v1/auth/otp/start", { phone: "11 0000 0001" });
step(`código enviado a ${start.phone}`);
const verified = await call<{ token: string; isNew: boolean }>("POST", "/v1/auth/otp/verify", { phone: start.phone, code: start.devCode });
token = verified.token;
step(`sesión iniciada (nuevo: ${verified.isNew})`);

try {

await call("PATCH", "/v1/me", { firstName: "Prueba", lastName: "MOVI" });
step("perfil actualizado");

const { city } = await call<{ city: { name: string; covered: boolean } }>("GET", `/v1/cities/resolve?lat=${ORIGIN.lat}&lng=${ORIGIN.lng}`);
step(`ciudad: ${city.name} (cobertura: ${city.covered})`);

const { results } = await call<{ results: unknown[] }>("GET", `/v1/places/autocomplete?q=terminal&lat=${ORIGIN.lat}&lng=${ORIGIN.lng}`);
step(`autocompletado: ${results.length} resultados`);

const { drivers } = await call<{ drivers: unknown[] }>("GET", `/v1/drivers/nearby?lat=${ORIGIN.lat}&lng=${ORIGIN.lng}`);
step(`autos cerca: ${drivers.length}`);

const quote = await call<{ id: string; distanceM: number; routeSource: string; options: { rideType: string; price: number }[] }>(
  "POST",
  "/v1/quotes",
  { origin: ORIGIN, destination: DEST },
);
step(`cotización ${(quote.distanceM / 1000).toFixed(1)} km vía ${quote.routeSource}: ${quote.options.map((o) => `${o.rideType} $${o.price}`).join(", ")}`);

const { ride } = await call<{ ride: { id: string; status: string } }>("POST", "/v1/rides", {
  quoteId: quote.id,
  rideType: "auto",
  paymentMethod: "cash",
  note: "Estoy en la esquina",
});
step(`viaje pedido (${ride.status})`);
fixtureRideId=ride.id;

const seen = new Set<string>();
let status = ride.status;
for (let i = 0; i < 120 && status !== "completed"; i++) {
  await sleep(1000);
  const r = (await call<{ ride: { status: string; etaS: number | null; driver: { firstName: string } | null } }>("GET", `/v1/rides/${ride.id}`)).ride;
  status = r.status;
  if (!seen.has(status)) {
    seen.add(status);
    step(`estado → ${status}${r.driver ? ` (${r.driver.firstName})` : ""}${r.etaS !== null ? `, ETA ${r.etaS}s` : ""}`);
    if (status === "accepted") {
      await call("POST", `/v1/rides/${ride.id}/messages`, { body: "Ya bajo" });
      const {messages}=await call<{messages:unknown[]}>('GET',`/v1/rides/${ride.id}/messages`);
      if(!messages.length)throw Error('El chat activo no guardó el mensaje');
    }
  }
}
if (status !== "completed") throw new Error(`El viaje quedó en ${status}`);

const closed=await app.request(`/v1/rides/${ride.id}/messages`,{headers:{Authorization:`Bearer ${token}`}});
if(closed.status!==409)throw Error('El chat del viaje terminado debe quedar cerrado');
step('chat activo comprobado; lectura posterior al viaje bloqueada');

await call("POST", `/v1/rides/${ride.id}/rate`, { rating: 5, tags: ["Amable"], tip: 500 });
step("calificado con 5 estrellas y propina");

const history = await call<{ rides: { price: number }[] }>("GET", "/v1/rides");
step(`historial: ${history.rides.length} viaje(s), total $${history.rides[0]?.price}`);

} finally {
  if (token) {
    if(fixtureRideId)await db()`delete from rides where id=${fixtureRideId}::uuid`;
    await call("DELETE", "/v1/me");
    if(fixtureRideId&&(await db()`select id from rides where id=${fixtureRideId}::uuid`).length)throw Error('La fixture no se limpió');
    step("cuenta de prueba eliminada");
  }
}
console.log("\nTodo OK ✅");

export {};
