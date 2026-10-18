// Punto de entrada para Vercel (detecta Hono automáticamente).
import { Hono } from "hono";
import { app } from "./api.js";
import type { AppEnv } from "./middleware/auth.js";

const server: Hono<AppEnv> = app;

export default server;
