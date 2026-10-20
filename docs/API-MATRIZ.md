# Matriz de rutas y evidencia HTTP

R-044. Cada ruta del inventario tiene rol, alcance y condición. `matrix` comprueba ausencia de sesión y modo incorrecto en todas las protegidas, cuerpo vacío/hostil en públicas; suites dedicadas cubren dueño/estados/firma/concurrencia. Esto no afirma todas las combinaciones posibles ni QA nativo. Ejecutar desde api/ con runner guardado a movi_test.

| Método/ruta | Rol | Propiedad | Condición de estado | Evidencia |
| --- | --- | --- | --- | --- |
| `POST /v1/driver/auth/from-passenger` | Sesión del modo origen | Cuenta propia | Teléfono verificado hace menos de 10 min | sessions/social |
| `POST /v1/auth/from-driver` | Sesión del modo origen | Cuenta propia | Teléfono verificado hace menos de 10 min | sessions/social |
| `POST /v1/auth/otp/start` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/auth/otp/verify` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `GET /v1/auth/providers` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/auth/social` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/auth/logout` | Sesión del modo | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/driver/auth/otp/start` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/driver/auth/otp/verify` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/driver/auth/social` | Público | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `POST /v1/driver/auth/logout` | Sesión del modo | Identidad/OTP verificados; modo propio | OTP TTL/intentos; social flag; logout conductor sin viaje | matrix + otp/social/sessions/consistency |
| `GET /v1/me` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `PATCH /v1/me` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `DELETE /v1/me` | Pasajero | Cuenta/lugares/dispositivo propios | Sin viaje iniciado; limpia solo modo pasajero | matrix + privacy/push |
| `GET /v1/me/places` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `PUT /v1/me/places/:kind{home\|work}` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `POST /v1/me/places` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `DELETE /v1/me/places/:id` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `GET /v1/places/autocomplete` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `GET /v1/places/details` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `GET /v1/places/reverse` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `GET /v1/cities/resolve` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `GET /v1/drivers/nearby` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `POST /v1/waitlist` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `POST /v1/quotes` | Público; sesión opcional donde indica API | Sin acceso a cuentas privadas | Validación/cobertura/cuotas; fallback explícito | matrix + tariffs/providers/consistency |
| `POST /v1/rides` | Pasajero | rider_id del token; quote propia o pública | Quote vigente; una vez por pasajero/quote; solo un activo | matrix + consistency/driver/privacy/payments/tariffs |
| `GET /v1/rides/active` | Pasajero | rider_id del token; quote propia o pública | Lectura propia; avance controlado de simulación/despacho | matrix + consistency/driver/privacy/payments/tariffs |
| `GET /v1/rides` | Pasajero | rider_id del token; quote propia o pública | Lectura propia; avance controlado de simulación/despacho | matrix + consistency/driver/privacy/payments/tariffs |
| `GET /v1/rides/:id` | Pasajero | rider_id del token; quote propia o pública | Lectura propia; avance controlado de simulación/despacho | matrix + consistency/driver/privacy/payments/tariffs |
| `POST /v1/rides/:id/cancel` | Pasajero | rider_id del token; quote propia o pública | searching/accepted/arrived | matrix + consistency/driver/privacy/payments/tariffs |
| `POST /v1/rides/:id/rate` | Pasajero | rider_id del token; quote propia o pública | completed; retry idéntico, monto MP reservado no cambia | matrix + consistency/driver/privacy/payments/tariffs |
| `GET /v1/rides/:id/messages` | Pasajero | rider_id del token; quote propia o pública | accepted/arrived/in_progress | matrix + consistency/driver/privacy/payments/tariffs |
| `POST /v1/rides/:id/messages` | Pasajero | rider_id del token; quote propia o pública | accepted/arrived/in_progress | matrix + consistency/driver/privacy/payments/tariffs |
| `POST /v1/rides/:id/pay/mercadopago` | Pasajero | rider_id del token; quote propia o pública | completed + MP no pagado/revertido; reserva única | matrix + consistency/driver/privacy/payments/tariffs |
| `POST /v1/driver/reapply` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/me` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `PUT /v1/driver/profile` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `DELETE /v1/driver/me` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Sin viaje asignado activo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/online` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Perfil completo/aprobado + GPS | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/offline` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/location` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/state` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/offers/:rideId/accept` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Oferta propia vigente; revalidación transaccional | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/offers/:rideId/reject` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/rides/:id` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/arrive` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | accepted + GPS fresco próximo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/start` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | arrived + PIN 4 dígitos; seis intentos | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/complete` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | in_progress o retry completed | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/cash` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | completed + cash; primer recibo inmutable | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/cancel` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/rides/:id/messages` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | accepted/arrived/in_progress | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/driver/rides/:id/messages` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | accepted/arrived/in_progress | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/earnings` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/history` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/ops/me` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/logout` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `PATCH /v1/ops/drivers/:id/status` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/drivers` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/drivers/:id` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/drivers/:id/decision` | reviewer/admin | Alcance operativo del rol; no sesiones app | Perfil completo; sin viaje activo al suspender/rechazar | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/audit` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/rides` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/rides/:id/events` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/rides/:id/contacts` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/rides/:id/actions` | reviewer/admin | Alcance operativo del rol; no sesiones app | Cancelar/reasignar solo antes de inicio por defecto | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/incidents` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/incidents` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `PATCH /v1/ops/incidents/:id` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/incidents/:id/notes` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/incidents/:id/notes` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/metrics` | viewer/reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/commission-rules` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/commission-rules` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/settlements` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/settlements/:id/close` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/settlements` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/settlements/:id/adjustments` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/settlements/:id` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/settlements/:id/export` | admin | Alcance operativo del rol; no sesiones app | Sin comisión no cierra; cerrado inmutable; ajustes separados | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/tariffs` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/tariffs` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/coverage` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/coverage` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/push/devices` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `DELETE /v1/push/devices/:deviceId` | Pasajero | Cuenta/lugares/dispositivo propios | Validación/rotación/cursor según API | matrix + privacy/push |
| `POST /v1/driver/push/devices` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `DELETE /v1/driver/push/devices/:deviceId` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `POST /v1/ops/payments/reconcile` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/payments/reconciliation` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/ops/telemetry` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/maintenance/retention` | admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/auth/social` | Público, banderas de operación | Allowlist exacta IdP | Apagado 503 por defecto | operations/ops-login |
| `POST /v1/driver/documents` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/driver/documents` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `DELETE /v1/driver/documents/:id` | Conductor; acciones operativas requieren aprobado | Ficha/sesión propia; viaje asignado u oferta propia | Validación y estado descritos en API/contrato operativo | matrix + driver/privacy/consistency/operations/push |
| `GET /v1/ops/drivers/:id/documents` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `POST /v1/ops/documents/:id/url` | reviewer/admin | Alcance operativo del rol; no sesiones app | Filtros/validación y auditoría según contrato | matrix + operations/payments/tariffs/hardening |
| `GET /v1/private-documents/:id` | Firma temporal + sesión operativa | Documento asociado a URL y sesión | 60 s; sesión/rol vigentes; mock solo local | operations |
| `POST /v1/webhooks/mercadopago` | Firma proveedor; configuración requerida | Referencia/importe/moneda o SID conocidos | Evento monotónico/idempotente; no confiar en body | payments/providers |
| `POST /v1/webhooks/twilio/status` | Firma proveedor; configuración requerida | Referencia/importe/moneda o SID conocidos | Evento monotónico/idempotente; no confiar en body | payments/providers |
