import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { assertEnv } from "./env.js";
import { ApiError } from "./lib/errors.js";
import type { AppEnv } from "./middleware/auth.js";
import { auth } from "./routes/auth.js";
import { driver } from "./routes/driver.js";
import { driverAuth } from "./routes/driverAuth.js";
import { geo } from "./routes/geo.js";
import { me } from "./routes/me.js";
import { quotes } from "./routes/quotes.js";
import { rides } from "./routes/rides.js";
import { webhooks } from "./routes/webhooks.js";
import { sessionBridge } from './routes/sessionBridge.js';

assertEnv();

export const app = new Hono<AppEnv>();

app.use(logger());
app.use(cors({ origin: "*", allowHeaders: ["Authorization", "Content-Type"], allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));

app.get("/", (c) => c.json({ name: "MOVI API", ok: true }));
app.get("/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

app.route('/v1', sessionBridge);
app.route("/v1/auth", auth);
app.route("/v1/me", me);
app.route("/v1", geo);
app.route("/v1/quotes", quotes);
app.route("/v1/rides", rides);
app.route("/v1/webhooks", webhooks);
// App MOVI Conductor. El ingreso va primero: el resto de /v1/driver exige sesión de conductor.
app.route("/v1/driver/auth", driverAuth);
app.route("/v1/driver", driver);

app.notFound((c) => c.json({ error: { code: "not_found", message: "Ruta inexistente" } }, 404));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: { code: err.code, message: err.message } }, err.status);
  }
  if (err instanceof SyntaxError) {
    return c.json({ error: { code: "invalid_json", message: "El cuerpo no es JSON válido" } }, 400);
  }
  console.error(err);
  return c.json({ error: { code: "internal", message: "Algo salió mal. Probá de nuevo." } }, 500);
});
