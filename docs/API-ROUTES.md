# Inventario de rutas API

Generado con `node scripts/document-api.mjs`. Fuente: rutas actuales del código; no equivale a certificación funcional ni a especificación OpenAPI. Ver [contratos y límites](API.md). Salud pública: `GET /` y `GET /health`.

| Método | Ruta | Acceso | Fuente |
| --- | --- | --- | --- |
| POST | `/v1/driver/auth/from-passenger` | Sesión del modo de origen y verificación de teléfono de menos de diez minutos | `api/src/routes/sessionBridge.ts` |
| POST | `/v1/auth/from-driver` | Sesión del modo de origen y verificación de teléfono de menos de diez minutos | `api/src/routes/sessionBridge.ts` |
| POST | `/v1/auth/otp/start` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/auth/otp/verify` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| GET | `/v1/auth/providers` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/auth/social` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/auth/logout` | Público; logout exige pasajero | `api/src/routes/auth.ts` |
| POST | `/v1/driver/auth/otp/start` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| POST | `/v1/driver/auth/otp/verify` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| POST | `/v1/driver/auth/social` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
| POST | `/v1/driver/auth/logout` | Público; logout exige conductor | `api/src/routes/driverAuth.ts` |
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
| POST | `/v1/quotes` | Sesión opcional | `api/src/routes/quotes.ts` |
| POST | `/v1/rides` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/active` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/:id` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/report` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/block` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/cancel` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/rate` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/rides/:id/messages` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/messages` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| POST | `/v1/rides/:id/pay/mercadopago` | Pasajero y propiedad | `api/src/routes/rides.ts` |
| GET | `/v1/blocks` | Pasajero; solo quien bloqueó | `api/src/routes/blocks.ts` |
| DELETE | `/v1/blocks/:id` | Pasajero; solo quien bloqueó | `api/src/routes/blocks.ts` |
| GET | `/v1/app/config` | Público; sin sesión | `api/src/routes/app-config.ts` |
| GET | `/v1/mp/oauth/callback` | Público; el state atado a la cuenta del conductor autoriza | `api/src/routes/mp.ts` |
| GET | `/v1/driver/mp/status` | Conductor autenticado | `api/src/routes/mp.ts` |
| POST | `/v1/driver/mp/oauth/url` | Conductor autenticado | `api/src/routes/mp.ts` |
| DELETE | `/v1/driver/mp` | Conductor autenticado | `api/src/routes/mp.ts` |
| POST | `/v1/driver/reapply` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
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
| POST | `/v1/driver/rides/:id/report` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/block` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/blocks` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| DELETE | `/v1/driver/blocks/:id` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/cancel` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/rides/:id/messages` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| POST | `/v1/driver/rides/:id/messages` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/earnings` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/driver/history` | Conductor; acciones operativas exigen aprobación | `api/src/routes/driver.ts` |
| GET | `/v1/ops/me` | Sesión operativa; permisos viewer/reviewer/admin | `api/src/routes/operations.ts` |
| POST | `/v1/ops/logout` | Sesión operativa; permisos viewer/reviewer/admin | `api/src/routes/operations.ts` |
| PATCH | `/v1/ops/drivers/:id/status` | Sesión operativa; permisos viewer/reviewer/admin | `api/src/routes/operations.ts` |
| GET | `/v1/ops/drivers` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/drivers/:id` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| POST | `/v1/ops/drivers/:id/decision` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/audit` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/rides` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/rides/:id/events` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| POST | `/v1/ops/rides/:id/contacts` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| POST | `/v1/ops/rides/:id/actions` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/incidents` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| POST | `/v1/ops/incidents` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| PATCH | `/v1/ops/incidents/:id` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| POST | `/v1/ops/incidents/:id/notes` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/incidents/:id/notes` | Operación: viewer lee, reviewer decide/soporta, admin revela contactos con motivo | `api/src/routes/operations-console.ts` |
| GET | `/v1/ops/metrics` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| GET | `/v1/ops/commission-rules` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| POST | `/v1/ops/commission-rules` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| POST | `/v1/ops/settlements` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| POST | `/v1/ops/settlements/:id/close` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| GET | `/v1/ops/settlements` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| POST | `/v1/ops/settlements/:id/adjustments` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| GET | `/v1/ops/settlements/:id` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| GET | `/v1/ops/settlements/:id/export` | Métricas para operación; reglas/liquidación solo admin | `api/src/routes/operations-finance.ts` |
| GET | `/v1/ops/tariffs` | Tarifas y cobertura solo admin; auditoría | `api/src/routes/operations-tariffs.ts` |
| POST | `/v1/ops/tariffs` | Tarifas y cobertura solo admin; auditoría | `api/src/routes/operations-tariffs.ts` |
| GET | `/v1/ops/coverage` | Tarifas y cobertura solo admin; auditoría | `api/src/routes/operations-tariffs.ts` |
| POST | `/v1/ops/coverage` | Tarifas y cobertura solo admin; auditoría | `api/src/routes/operations-tariffs.ts` |
| POST | `/v1/push/devices` | Pasajero, dispositivo propio | `api/src/routes/push.ts` |
| DELETE | `/v1/push/devices/:deviceId` | Pasajero, dispositivo propio | `api/src/routes/push.ts` |
| POST | `/v1/driver/push/devices` | Conductor, dispositivo propio | `api/src/routes/push.ts` |
| DELETE | `/v1/driver/push/devices/:deviceId` | Conductor, dispositivo propio | `api/src/routes/push.ts` |
| POST | `/v1/ops/payments/reconcile` | Conciliación admin; lectura reviewer/admin | `api/src/routes/operations-payments.ts` |
| GET | `/v1/ops/payments/reconciliation` | Conciliación admin; lectura reviewer/admin | `api/src/routes/operations-payments.ts` |
| GET | `/v1/ops/telemetry` | Telemetría reviewer/admin; retención admin, apagada por defecto | `api/src/routes/operations-maintenance.ts` |
| POST | `/v1/ops/maintenance/retention` | Telemetría reviewer/admin; retención admin, apagada por defecto | `api/src/routes/operations-maintenance.ts` |
| POST | `/v1/ops/auth/social` | Apagado por defecto; ensayo local o Google operativo con bandera/allowlist propia | `api/src/routes/operations-auth.ts` |
| POST | `/v1/driver/documents` | Conductor autenticado y propiedad | `api/src/routes/private-documents.ts` |
| GET | `/v1/driver/documents` | Conductor autenticado y propiedad | `api/src/routes/private-documents.ts` |
| DELETE | `/v1/driver/documents/:id` | Conductor autenticado y propiedad | `api/src/routes/private-documents.ts` |
| GET | `/v1/ops/drivers/:id/documents` | Documentos privados solo reviewer/admin, vista auditada | `api/src/routes/private-documents.ts` |
| POST | `/v1/ops/documents/:id/url` | Documentos privados solo reviewer/admin, vista auditada | `api/src/routes/private-documents.ts` |
| GET | `/v1/private-documents/:id` | URL firmada de 60 s, sesión operativa vigente y rol | `api/src/routes/private-documents.ts` |
| POST | `/v1/client-errors` | Público; sin sesión, con topes por IP, por error repetido y globales (202 aunque se pase un tope) | `api/src/routes/client-errors.ts` |
| GET | `/v1/ops/client-errors` | Operación: cualquier rol, incluido solo lectura | `api/src/routes/client-errors.ts` |
| POST | `/v1/webhooks/mercadopago` | Firma de proveedor y validación de recurso/importe; sandbox real pendiente | `api/src/routes/webhooks.ts` |
| POST | `/v1/webhooks/twilio/status` | Firma de proveedor y validación de recurso/importe; sandbox real pendiente | `api/src/routes/webhooks.ts` |
