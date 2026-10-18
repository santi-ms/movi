import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db.js";
import { notFound, parse } from "../lib/errors.js";
import { currentUser, requireAuth, type AppEnv } from "../middleware/auth.js";

export const me = new Hono<AppEnv>();
me.use(requireAuth);

me.get("/", (c) => c.json({ user: currentUser(c) }));

me.patch("/", async (c) => {
  const user = currentUser(c);
  const body = parse(
    z.object({
      firstName: z.string().trim().min(1, "Ingresá tu nombre").max(40).optional(),
      lastName: z.string().trim().max(40).optional(),
      email: z.union([z.email("Email inválido"), z.literal("")]).optional(),
    }),
    await c.req.json(),
  );
  const [row] = (await db()`
    update users set
      first_name = coalesce(${body.firstName ?? null}, first_name),
      last_name = coalesce(${body.lastName ?? null}, last_name),
      email = case when ${body.email ?? null}::text is null then email else nullif(${body.email ?? ""}, '') end,
      updated_at = now()
    where id = ${user.id}
    returning id, phone, first_name, last_name, email, rating, created_at
  `) as Record<string, unknown>[];
  if (!row) throw notFound();
  return c.json({
    user: {
      id: row.id,
      phone: row.phone,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      rating: Number(row.rating),
      createdAt: new Date(row.created_at as string).toISOString(),
    },
  });
});

/** Borrado de cuenta desde la app (obligatorio para App Store, guía 5.1.1(v)). */
me.delete("/", async (c) => {
  const user = currentUser(c);
  await db().transaction((sql) => [
    sql`update rides set status = 'canceled', canceled_at = now(), canceled_by = 'rider', cancel_reason = 'Cuenta eliminada'
        where rider_id = ${user.id} and status in ('searching', 'accepted', 'arrived', 'in_progress')`,
    sql`delete from users where id = ${user.id}`,
  ]);
  return c.json({ ok: true });
});

const placeSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  address: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

type SavedRow = { id: string; kind: string; label: string; address: string; lat: number; lng: number };
const toPlace = (r: SavedRow) => ({ id: r.id, kind: r.kind, label: r.label, address: r.address, lat: r.lat, lng: r.lng });

me.get("/places", async (c) => {
  const user = currentUser(c);
  const rows = (await db()`
    select id, kind, label, address, lat, lng from saved_places where user_id = ${user.id}
    order by case kind when 'home' then 0 when 'work' then 1 else 2 end, created_at
  `) as SavedRow[];
  return c.json({ places: rows.map(toPlace) });
});

me.put("/places/:kind{home|work}", async (c) => {
  const user = currentUser(c);
  const kind = c.req.param("kind");
  const body = parse(placeSchema, await c.req.json());
  const label = body.label ?? (kind === "home" ? "Casa" : "Trabajo");
  const [row] = (await db()`
    insert into saved_places (user_id, kind, label, address, lat, lng)
    values (${user.id}, ${kind}, ${label}, ${body.address}, ${body.lat}, ${body.lng})
    on conflict (user_id, kind) where kind in ('home', 'work')
    do update set label = excluded.label, address = excluded.address, lat = excluded.lat, lng = excluded.lng
    returning id, kind, label, address, lat, lng
  `) as SavedRow[];
  return c.json({ place: toPlace(row!) });
});

me.post("/places", async (c) => {
  const user = currentUser(c);
  const body = parse(placeSchema.extend({ label: z.string().trim().min(1).max(40) }), await c.req.json());
  const [row] = (await db()`
    insert into saved_places (user_id, kind, label, address, lat, lng)
    values (${user.id}, 'other', ${body.label}, ${body.address}, ${body.lat}, ${body.lng})
    returning id, kind, label, address, lat, lng
  `) as SavedRow[];
  return c.json({ place: toPlace(row!) }, 201);
});

me.delete("/places/:id", async (c) => {
  const user = currentUser(c);
  await db()`delete from saved_places where id = ${c.req.param("id")} and user_id = ${user.id}`;
  return c.json({ ok: true });
});
