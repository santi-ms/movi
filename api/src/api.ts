import { Hono } from "hono";
import {env} from './env.js';
import {requestSecurity,requestBudget,originAllowed} from './middleware/security.js';
import {countRequest} from './lib/telemetry.js';
import { cors } from "hono/cors";
import { randomUUID } from 'node:crypto';
import { assertEnv } from "./env.js";
import { ApiError } from "./lib/errors.js";
import type { AppEnv } from "./middleware/auth.js";
import {passengerPush,driverPush} from './routes/push.js';
import { auth } from "./routes/auth.js";
import { driver } from "./routes/driver.js";
import { driverAuth } from "./routes/driverAuth.js";
import { geo } from "./routes/geo.js";
import { me } from "./routes/me.js";
import { quotes } from "./routes/quotes.js";
import { rides } from "./routes/rides.js";
import { webhooks } from "./routes/webhooks.js";
import { sessionBridge } from './routes/sessionBridge.js';
import { operations } from './routes/operations.js';
import {documentDownloads} from './routes/private-documents.js';
import {operationsAuth} from './routes/operations-auth.js';
import {pushDrain} from './middleware/push-drain.js';
import {blocks} from './routes/blocks.js';
import {appConfig} from './routes/app-config.js';
import {clientErrors} from './routes/client-errors.js';
import {mpPublic,driverMp} from './routes/mp.js';
import {appVersionGate} from './middleware/app-version.js';

assertEnv();

export const app = new Hono<AppEnv>();

app.use(async (c, next) => {
  const requestId = randomUUID();
  c.header('X-Request-ID', requestId);
  const started = Date.now();
  await next();
  countRequest(c.req.method,c.req.routePath,c.res.status,Date.now()-started);
  console.log(JSON.stringify({ event: 'http', requestId, method: c.req.method,
    route: c.req.routePath, status: c.res.status, durationMs: Date.now() - started }));
});
app.use(requestSecurity);
app.use(cors({origin:origin=>originAllowed(origin)?origin:'',allowHeaders:['Authorization','Content-Type','X-MOVI-App-Version','X-MOVI-Platform'],allowMethods:['GET','POST','PUT','PATCH','DELETE'],exposeHeaders:['X-Request-ID','Retry-After']}));
app.use(requestBudget);
app.use('/v1/*', appVersionGate);
app.use('/v1/rides/*', pushDrain);
app.use('/v1/driver/*', pushDrain);

app.get("/", (c) => c.json({ name: "MOVI API", ok: true }));
app.get("/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

app.route('/v1', sessionBridge);
app.route('/v1/ops/auth',operationsAuth);
app.route('/v1/ops', operations);
app.route('/v1/private-documents',documentDownloads);
app.route("/v1/auth", auth);
app.route("/v1/push/devices",passengerPush);
app.route("/v1/driver/push/devices",driverPush);
app.route("/v1/me", me);
app.route("/v1", geo);
app.route("/v1/quotes", quotes);
app.route("/v1/rides", rides);
app.route("/v1/blocks", blocks);
app.route("/v1/app", appConfig);
app.route("/v1/client-errors", clientErrors);
app.route("/v1/mp", mpPublic);
app.route("/v1/webhooks", webhooks);
// App MOVI Conductor. El ingreso va primero: el resto de /v1/driver exige sesión de conductor.
app.route("/v1/driver/auth", driverAuth);
app.route("/v1/driver/mp", driverMp);
app.route("/v1/driver", driver);

app.notFound((c) => c.json({ error: { code: "not_found", message: "Ruta inexistente" } }, 404));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    if(err.status===429)c.header('Retry-After','60');
    return c.json({ error: { code: err.code, message: err.message } }, err.status);
  }
  if (err instanceof SyntaxError) {
    return c.json({ error: { code: "invalid_json", message: "El cuerpo no es JSON válido" } }, 400);
  }
  // Nunca registrar cuerpo, SQL, credenciales, teléfonos ni stack del proveedor.
  const code = 'code' in err && typeof err.code === 'string' && /^[A-Z0-9]{5}$/.test(err.code) ? err.code : undefined;
  console.error(JSON.stringify({ event: 'internal_error', requestId: c.res.headers.get('X-Request-ID'), type: err.name, code }));
  return c.json({ error: { code: "internal", message: "Algo salió mal. Probá de nuevo." } }, 500);
});
