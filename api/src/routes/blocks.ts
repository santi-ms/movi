import { Hono } from "hono";
import { z } from "zod";
import { notFound, parse } from "../lib/errors.js";
import { currentUser, requireAuth, type AppEnv } from "../middleware/auth.js";
import { listRiderBlocks, removeBlock } from "../services/blocks.js";

/** Conductores que el pasajero bloqueó (se bloquean desde un viaje: POST /v1/rides/:id/block). */
export const blocks = new Hono<AppEnv>();
blocks.use(requireAuth);

blocks.get("/", async (c) => c.json({ blocks: await listRiderBlocks(currentUser(c).id) }));

blocks.delete("/:id", async (c) => {
  const id = parse(z.string(), c.req.param("id"));
  if (!z.uuid().safeParse(id).success) throw notFound("No encontramos ese bloqueo.");
  await removeBlock("rider", currentUser(c).id, id);
  return c.json({ ok: true });
});
