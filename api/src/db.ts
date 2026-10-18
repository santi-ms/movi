import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { env } from "./env.js";

let client: NeonQueryFunction<false, false> | null = null;

/** Cliente HTTP de Neon: sin conexiones abiertas, ideal para funciones serverless. */
export function db() {
  if (!client) client = neon(env.databaseUrl);
  return client;
}

export const toNumber = (v: unknown) => (v === null || v === undefined ? null : Number(v));
export const toIso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
