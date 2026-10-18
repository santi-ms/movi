// Servidor local de desarrollo: `npm run dev`
import { networkInterfaces } from "node:os";
import { serve } from "@hono/node-server";
import { app } from "./api.js";
import { assertEnv, env } from "./env.js";

assertEnv();

serve({ fetch: app.fetch, port: env.port, hostname: "0.0.0.0" }, ({ port }) => {
  const lan = Object.values(networkInterfaces())
    .flat()
    .find((i) => i && i.family === "IPv4" && !i.internal)?.address;
  console.log(`MOVI API lista en http://localhost:${port}`);
  if (lan) console.log(`Desde el celular (misma Wi-Fi): http://${lan}:${port}`);
});
