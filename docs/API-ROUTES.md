# Inventario de rutas API

Generado con `node scripts/document-api.mjs`. Fuente: rutas actuales del código; no equivale a certificación funcional ni a especificación OpenAPI. Ver [contratos y límites](API.md). Salud pública: `GET /` y `GET /health`.

| Método | Ruta | Acceso | Fuente |
| --- | --- | --- | --- |
| POST | `/v1/auth/otp/start` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/auth/otp/verify` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/auth/logout` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| GET | `/v1/authsessionId` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/driver/auth/otp/start` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| POST | `/v1/driver/auth/otp/verify` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| POST | `/v1/driver/auth/logout` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| GET | `/v1/driver/authdriverSessionId` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| GET | `/v1/me` | Pasajero | `api/src/routes/me.ts` |
| PATCH | `/v1/me` | Pasajero | `api/src/routes/me.ts` |
| DELETE | `/v1/me` | Pasajero | `api/src/routes/me.ts` |
| GET | `/v1/me/places` | Pasajero | `api/src/routes/me.ts` |
| PUT | `/v1/me/places/:kind{home\|work}` | Pasajero | `api/src/routes/me.ts` |
| POST | `/v1/me/places` | Pasajero | `api/src/routes/me.ts` |
| DELETE | `/v1/me/places/:id` | Pasajero | `api/src/routes/me.ts` |
| GET | `/v1/places/autocomplete` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| GET | `/v1/places/details` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| GET | `/v1/places/reverse` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| GET | `/v1/cities/resolve` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| GET | `/v1/drivers/nearby` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| POST | `/v1/waitlist` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| GET | `/v1user` | Público; waitlist admite sesión | `api/src/routes/geo.ts` |
| POST | `/v1/quotes` | Sesión opcional | `api/src/routes/quotes.ts` |
| GET | `/v1/quotesuser` | Sesión opcional | `api/src/routes/quotes.ts` |
| POST | `/v1/rides` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/active` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/:id` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/cancel` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/rate` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/:id/messages` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/messages` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/pay/mercadopago` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/driver/me` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| PUT | `/v1/driver/profile` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| DELETE | `/v1/driver/me` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/online` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/offline` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/location` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/state` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/offers/:rideId/accept` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/offers/:rideId/reject` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/rides/:id` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/arrive` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/start` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/complete` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/cash` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/cancel` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/rides/:id/messages` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/messages` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/earnings` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/history` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/webhooks/mercadopago` | Proveedor; validación de pago en revisión | `api/src/routes/webhooks.ts` |
